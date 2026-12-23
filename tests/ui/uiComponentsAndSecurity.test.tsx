// We verify UI components (SafetyBadge, CompressedPhotoInput), Zod boundary schemas, Supabase URL allowlist,
// syncEngine failure/retry/mutex/offline paths, and ILP edge cases (TEST-2, TEST-3, TEST-6, SEC-4, AI-1, PERF-2, CQ-5).
import 'fake-indexeddb/auto';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../src/i18n';
import { SafetyBadge } from '../../src/components/ui/SafetyBadge';
import { CompressedPhotoInput } from '../../src/components/ui/CompressedPhotoInput';
import { createBarfiqDatabase } from '../../src/db/barfiqDb';
import { BarfiqRepository } from '../../src/db/repositories';
import { fetchOlderHistoryOnline, flushSyncQueue } from '../../src/db/syncEngine';
import { solveIntegerLinearProgram, solveInventoryAllocation } from '../../src/domain/ilpSolver';
import {
  MAX_LANGUAGE_INPUT_CHARS,
  runBoundedLanguageTask,
} from '../../src/lib/i18nLanguageParser';
import * as supabaseClientModule from '../../src/lib/supabaseClient';
import {
  BatchProductionInputSchema,
  DogProfileInputSchema,
  FeedingLogInputSchema,
  HealthEventInputSchema,
} from '../../src/validation/schemas';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('UI Components (TEST-2)', () => {
  it('renders all 4 SafetyBadge statuses without role="status" and prints trace paths when enabled', () => {
    const statuses = ['SUITABLE', 'PREFERENCE_ONLY', 'CANNOT_VERIFY', 'FORBIDDEN'] as const;
    for (const status of statuses) {
      const { unmount } = render(
        <SafetyBadge
          status={status}
          showTrace={status === 'FORBIDDEN'}
          result={
            status === 'FORBIDDEN'
              ? {
                  status: 'FORBIDDEN',
                  engineVersion: '2.0.0',
                  canAutoPlan: false,
                  requiresWarningOnManualLog: true,
                  conflicts: [
                    {
                      status: 'FORBIDDEN',
                      reasonCode: 'ALLERGEN_GROUP_BAN',
                      restrictionType: 'CONFIRMED_ALLERGY',
                      matchedLabel: 'POULTRY',
                      tracePath: ['Mix', 'Kuřecí prsa'],
                    },
                  ],
                }
              : undefined
          }
        />,
      );
      expect(screen.queryByRole('status')).toBeNull();
      if (status === 'FORBIDDEN') {
        expect(screen.getByText('Mix > Kuřecí prsa')).toBeInTheDocument();
      }
      unmount();
    }
  });

  it('shows an accessible role="alert" error when CompressedPhotoInput receives an unsupported file type', async () => {
    const user = userEvent.setup({ applyAccept: false });
    const onCompressed = vi.fn();
    render(<CompressedPhotoInput id="photo-test" onCompressed={onCompressed} />);
    const input = document.getElementById('photo-test') as HTMLInputElement;
    const badFile = new File(['hello'], 'notes.txt', { type: 'text/plain' });
    await user.upload(input, badFile);
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(onCompressed).not.toHaveBeenCalled();
  });
});

describe('Zod Boundary Schemas (TEST-2 / CQ-11)', () => {
  it('accepts valid inputs and rejects invalid bounds across dog, feeding, batch, and health schemas', () => {
    expect(
      DogProfileInputSchema.safeParse({
        name: 'Argo',
        breedId: 'breed-border-collie',
        sex: 'MALE',
        birthDate: '2023-05-01',
        isNeutered: false,
        currentWeightKg: 20,
        targetWeightKg: 20,
        lifeStage: 'ADULT',
        activityLevel: 'NORMAL',
        bcs: 5,
        mcs: 'NORMAL',
      }).success,
    ).toBe(true);
    expect(DogProfileInputSchema.safeParse({ name: '', bcs: 99 }).success).toBe(false);
    expect(FeedingLogInputSchema.safeParse({ dogId: '', fedAt: '', grams: -5 }).success).toBe(false);
    expect(
      BatchProductionInputSchema.safeParse({
        recipeId: 'rec-1',
        actualYieldGrams: 1000,
        portionCount: 4,
        storageLocationId: 'loc-1',
        batchCode: 'B-1',
        preparedAt: '2026-12-01',
        expiresAt: '2026-12-30',
      }).success,
    ).toBe(true);
    expect(
      HealthEventInputSchema.safeParse({ eventType: 'STOOL', title: 'OK', stoolScore: 99 }).success,
    ).toBe(false);
  });
});

describe('Supabase URL Allowlist & Sync Engine Resilience (SEC-4, TEST-3, PERF-2, CQ-5, CQ-1)', () => {
  it('enforces strict https://<20-char>.supabase.co hostname allowlist and ignores stale localStorage overrides', () => {
    expect(supabaseClientModule.isAllowedSupabaseUrl('https://zsqaekkbzlofsrlteoav.supabase.co')).toBe(true);
    expect(supabaseClientModule.isAllowedSupabaseUrl('https://evil.example.com')).toBe(false);
    expect(supabaseClientModule.isAllowedSupabaseUrl('http://zsqaekkbzlofsrlteoav.supabase.co')).toBe(false);

    vi.stubEnv('VITE_SUPABASE_URL', '');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', '');
    window.localStorage.setItem(
      'barfiq_supabase_runtime_config_v1',
      JSON.stringify({
        url: 'https://zsqaekkbzlofsrlteoav.supabase.co',
        publishableKey: 'sb_publishable_stale_override_123456',
      }),
    );

    expect(supabaseClientModule.getSupabaseConfig()).toBeNull();
    expect(window.localStorage.getItem('barfiq_supabase_runtime_config_v1')).toBeNull();

    vi.stubEnv('VITE_SUPABASE_URL', 'https://zsqaekkbzlofsrlteoav.supabase.co');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_env_1234567890');
    expect(supabaseClientModule.getSupabaseConfig()).toEqual({
      url: 'https://zsqaekkbzlofsrlteoav.supabase.co',
      publishableKey: 'sb_publishable_env_1234567890',
    });

    vi.unstubAllEnvs();
  });

  it('coalesces concurrent flushSyncQueue calls, increments attempts on failure, and keeps feedingSnapshots PENDING_UPLOAD if snapshot sync fails', async () => {
    const db = createBarfiqDatabase(`barfiq-sync-resilience-${Date.now()}`);
    const repo = new BarfiqRepository(db);
    await repo.ensureReferenceDataSeeded();
    const user = await repo.registerLocalUser('sync@barfiq.cz', 'Sync Tester');
    await repo.acceptLegalConsent(user.id, 'cs');
    const hh = await repo.createHousehold(user, 'Sync HH');
    const dog = await repo.createDog(user.id, {
      householdId: hh.id,
      name: 'Rex',
      breedId: 'breed-border-collie',
      sex: 'MALE',
      birthDate: '2023-01-01',
      isNeutered: false,
      currentWeightKg: 20,
      targetWeightKg: 20,
      lifeStage: 'ADULT',
      activityLevel: 'NORMAL',
      bcs: 5,
      mcs: 'NORMAL',
      mealsPerDay: 2,
    });

    await repo.logFeedingEvent(user.id, {
      householdId: hh.id,
      dogId: dog.id,
      fedAt: '2026-12-20T09:00:00Z',
      items: [
        { refKind: 'INGREDIENT', refId: 'ing-beef-chuck', label: 'Beef', grams: 250, stockLotId: null },
      ],
      notes: '',
      hadSafetyOverride: false,
    });

    let calls = 0;
    const flakyTransport = async (item: { entityTable: string }) => {
      calls += 1;
      if (item.entityTable === 'feeding_snapshots') {
        throw new Error('Transient 503');
      }
    };

    // Concurrent calls must coalesce into one single pass (PERF-2).
    const [resA, resB] = await Promise.all([
      flushSyncQueue(db, flakyTransport),
      flushSyncQueue(db, flakyTransport),
    ]);
    expect(resA).toEqual(resB);
    expect(resA.failedCount).toBe(1);
    expect(calls).toBeGreaterThan(0);

    // Snapshot MUST remain PENDING_UPLOAD when feeding_events succeeded but feeding_snapshots failed (CQ-1).
    const snaps = await db.feedingSnapshots.toArray();
    expect(snaps).toHaveLength(1);
    expect(snaps[0].syncStatus).toBe('PENDING_UPLOAD');

    const remaining = await db.syncQueue.toArray();
    expect(remaining).toHaveLength(1);
    expect(remaining[0].entityTable).toBe('feeding_snapshots');
    expect(remaining[0].attempts).toBe(1);
    expect(remaining[0].lastError).toBe('Transient 503');

    await db.delete();
  });

  it('surfaces Supabase errors in fetchOlderHistoryOnline instead of returning empty fromCloud: true (CQ-5)', async () => {
    const fakeClient = {
      from: () => ({
        select: () => ({
          eq: () => ({
            lt: () => ({
              order: () => ({
                limit: async () => ({ data: null, error: { message: 'JWT expired' } }),
              }),
            }),
          }),
        }),
      }),
    };
    vi.spyOn(supabaseClientModule, 'getSupabaseClient').mockReturnValue(fakeClient as never);
    const res = await fetchOlderHistoryOnline('dog-1', '2026-01-01T00:00:00Z');
    expect(res.fromCloud).toBe(false);
    expect(res.error).toBe('JWT expired');
  });
});

describe('ILP Solver Edge Cases (TEST-6) & Bounded Language Guardrails (AI-1)', () => {
  it('handles infeasible ILPs, empty candidates, sub-step stock, and zero targets cleanly', () => {
    const infeasible = solveIntegerLinearProgram({
      objective: [1],
      constraints: [
        { coefficients: [1], sense: '>=', rhs: 5 },
        { coefficients: [1], sense: '<=', rhs: 2 },
      ],
      integerIndices: [0],
    });
    expect(infeasible.status).toBe('INFEASIBLE');

    const empty = solveInventoryAllocation({ targetGrams: 300, candidates: [] });
    expect(empty.allocations).toHaveLength(0);
    expect(empty.shortfallGrams).toBe(300);

    const subStep = solveInventoryAllocation({
      targetGrams: 100,
      stepGrams: 10,
      candidates: [{ lotId: 'tiny', availableGrams: 4, fefoUrgencyBonus: 10, rotationPenalty: 0 }],
    });
    expect(subStep.totalAllocatedGrams).toBe(0);

    const zeroTarget = solveInventoryAllocation({
      targetGrams: 0,
      candidates: [{ lotId: 'lot-1', availableGrams: 500, fefoUrgencyBonus: 5, rotationPenalty: 0 }],
    });
    expect(zeroTarget.totalAllocatedGrams).toBe(0);
  });

  it('enforces input length cap and strips nested script tags + javascript: URIs (AI-1)', async () => {
    await expect(
      runBoundedLanguageTask(
        { purpose: 'UI_TRANSLATION', inputText: 'a'.repeat(MAX_LANGUAGE_INPUT_CHARS + 1) },
        async () => 'ok',
      ),
    ).rejects.toThrow(/LANGUAGE_INPUT_TOO_LONG/);

    const clean = await runBoundedLanguageTask(
      { purpose: 'UI_TRANSLATION', inputText: 'Hello' },
      async () => '<scr<script>ipt>alert(1)</script>javascript:alert(2) Ahoj — svet',
    );
    expect(clean).not.toMatch(/<script|javascript:/i);
    expect(clean).not.toContain('\u2014');
  });
});
