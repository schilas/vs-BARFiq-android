// @vitest-environment node
// We verify full stock-lot removal and partial gram deduction end-to-end:
// idempotent stockTransactions, atomic ACTIVE reservation release, future mealPlan NEEDS_REVIEW flagging,
// untouched historical feedingSnapshots & CONSUMED records, exclusion from FEFO/planner/swap candidates,
// and clean PostgreSQL 17 sync without resurrecting removed stock.
import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { describe, expect, it } from 'vitest';
import { createBarfiqDatabase } from '../../src/db/barfiqDb';
import { BarfiqRepository } from '../../src/db/repositories';
import { createSupabaseSyncTransport, flushSyncQueue } from '../../src/db/syncEngine';
import { calculateDogNutritionalNeeds } from '../../src/domain/dogNeeds';
import { generateWeeklyPlan, getEligibleSwapCandidates } from '../../src/domain/mealPlanner';

const migrationFiles = [
  'supabase/migrations/20261202000001_barfiq_schema.sql',
  'supabase/migrations/20261202000002_catalog_nutrients_extension.sql',
  'supabase/migrations/20261207000001_v22_delta.sql',
  'supabase/migrations/20261222000001_rls_consent_and_custom_diet.sql',
  'supabase/migrations/20261222000002_security_rls_and_governance.sql',
  'supabase/seed.sql',
];

function createPgliteSupabaseAdapter(pg: PGlite) {
  return {
    from: (table: string) => ({
      upsert: async (row: Record<string, unknown>) => {
        try {
          const cols = Object.keys(row);
          const vals = cols.map((c) => row[c]);
          const placeholders = cols.map((_, i) => `$${i + 1}`).join(', ');
          const updates = cols
            .filter((c) => c !== 'id')
            .map((c) => `"${c}" = excluded."${c}"`)
            .join(', ');
          const sql = updates
            ? `insert into public."${table}" (${cols.map((c) => `"${c}"`).join(', ')}) values (${placeholders}) on conflict (id) do update set ${updates};`
            : `insert into public."${table}" (${cols.map((c) => `"${c}"`).join(', ')}) values (${placeholders}) on conflict (id) do nothing;`;
          await pg.query(sql, vals);
          return { error: null };
        } catch (err) {
          return { error: { message: err instanceof Error ? err.message : String(err) } };
        }
      },
      update: (patch: Record<string, unknown>) => ({
        eq: async (col: string, val: unknown) => {
          try {
            const cols = Object.keys(patch);
            const vals = cols.map((c) => patch[c]);
            const sets = cols.map((c, i) => `"${c}" = $${i + 1}`).join(', ');
            await pg.query(
              `update public."${table}" set ${sets} where "${col}" = $${cols.length + 1};`,
              [...vals, val],
            );
            return { error: null };
          } catch (err) {
            return { error: { message: err instanceof Error ? err.message : String(err) } };
          }
        },
      }),
      delete: () => ({
        eq: async (col: string, val: unknown) => {
          try {
            await pg.query(`delete from public."${table}" where "${col}" = $1;`, [val]);
            return { error: null };
          } catch (err) {
            return { error: { message: err instanceof Error ? err.message : String(err) } };
          }
        },
      }),
    }),
    rpc: async (fnName: string, args: Record<string, unknown>) => {
      try {
        const keys = Object.keys(args);
        const vals = keys.map((k) => args[k]);
        const namedArgs = keys.map((k, i) => `${k} => $${i + 1}`).join(', ');
        await pg.query(`select public."${fnName}"(${namedArgs});`, vals);
        return { error: null };
      } catch (err) {
        return { error: { message: err instanceof Error ? err.message : String(err) } };
      }
    },
  };
}

describe('Stock lot partial gram deduction and full removal', () => {
  it('deducts partial grams idempotently, preserves valid reservations, and releases excess reservations while flagging future plans NEEDS_REVIEW', async () => {
    const db = createBarfiqDatabase(`barfiq-stock-deduct-${Date.now()}`);
    const repo = new BarfiqRepository(db);
    await repo.ensureReferenceDataSeeded();

    const user = await repo.registerLocalUser('stock@barfiq.cz', 'Stock Owner');
    await repo.acceptLegalConsent(user.id, 'cs');
    const hh = await repo.createHousehold(user, 'Domácnost');
    const dog = await repo.createDog(user.id, {
      householdId: hh.id,
      name: 'Rex',
      breedId: 'breed-border-collie',
      sex: 'MALE',
      birthDate: '2022-05-01',
      isNeutered: false,
      currentWeightKg: 20,
      targetWeightKg: 20,
      lifeStage: 'ADULT',
      activityLevel: 'NORMAL',
      bcs: 5,
      mcs: 'NORMAL',
      mealsPerDay: 2,
    });

    const locations = await db.storageLocations.where('householdId').equals(hh.id).toArray();
    const freezer = locations.find((l) => l.locationType === 'FREEZER')!;

    const lot = await repo.addStockLot(user.id, {
      householdId: hh.id,
      storageLocationId: freezer.id,
      locationType: 'FREEZER',
      refKind: 'INGREDIENT',
      refId: 'ing-beef-chuck',
      label: 'Hovězí svalovina',
      batchCode: 'B-100',
      initialGrams: 1000,
      initialPortions: 4,
      preparedAt: '2026-12-20T00:00:00Z',
      expiresAt: '2027-06-01T23:59:59Z',
    });

    // Reserve 400 g on a future planned meal.
    const futureDate = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const planned = await repo.addManualPlannedMeal(user.id, {
      householdId: hh.id,
      dogId: dog.id,
      plannedDate: futureDate,
      mealSlot: 1,
      refKind: 'STOCK_LOT',
      refId: lot.id,
      label: lot.label,
      grams: 400,
    });

    // 1. Reject invalid deductions (<= 0 or > remainingGrams).
    await expect(
      repo.adjustStockLotGrams(user.id, {
        householdId: hh.id,
        stockLotId: lot.id,
        deductGrams: 0,
      }),
    ).rejects.toThrow();
    await expect(
      repo.adjustStockLotGrams(user.id, {
        householdId: hh.id,
        stockLotId: lot.id,
        deductGrams: 1500,
      }),
    ).rejects.toThrow();

    // 2. Partial deduction of 200 g leaves 800 g (>= 400 g reserved), so ACTIVE lock and plan stay intact.
    const res1 = await repo.adjustStockLotGrams(user.id, {
      householdId: hh.id,
      stockLotId: lot.id,
      deductGrams: 200,
      idempotencyKey: 'adj-key-1',
    });
    expect(res1.wasDuplicateReplay).toBe(false);
    expect(res1.lot.remainingGrams).toBe(800);
    expect(res1.releasedReservationCount).toBe(0);
    expect(res1.flaggedPlanIds).toHaveLength(0);

    // Replaying the same idempotencyKey must NOT deduct again.
    const replay = await repo.adjustStockLotGrams(user.id, {
      householdId: hh.id,
      stockLotId: lot.id,
      deductGrams: 200,
      idempotencyKey: 'adj-key-1',
    });
    expect(replay.wasDuplicateReplay).toBe(true);
    expect((await db.stockLots.get(lot.id))?.remainingGrams).toBe(800);

    // 3. Partial deduction of 500 g leaves 300 g (< 400 g reserved) -> releases ACTIVE lock & flags plan NEEDS_REVIEW.
    const res2 = await repo.adjustStockLotGrams(user.id, {
      householdId: hh.id,
      stockLotId: lot.id,
      deductGrams: 500,
      idempotencyKey: 'adj-key-2',
    });
    expect(res2.lot.remainingGrams).toBe(300);
    expect(res2.releasedReservationCount).toBe(1);
    expect(res2.flaggedPlanIds).toContain(planned.plan.id);

    const updatedPlan = await db.mealPlans.get(planned.plan.id);
    expect(updatedPlan?.status).toBe('NEEDS_REVIEW');
    const updatedMeal = await db.plannedMeals.get(planned.meal.id);
    expect(updatedMeal?.needsReview).toBe(true);

    const locks = await db.stockReservations.where('stockLotId').equals(lot.id).toArray();
    expect(locks[0].status).toBe('RELEASED');

    await db.delete();
  });

  it('removes a stock lot completely, preserves historical feedingSnapshots & CONSUMED locks, excludes it from planning/swaps, and syncs cleanly to Postgres 17', async () => {
    const pg = new PGlite();
    await pg.exec(`
      do $$ begin
        if not exists (select 1 from pg_roles where rolname = 'authenticated') then
          create role authenticated;
        end if;
        if not exists (select 1 from pg_roles where rolname = 'anon') then
          create role anon;
        end if;
      end $$;
      create schema if not exists auth;
      create or replace function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
      $$;
    `);
    for (const relPath of migrationFiles) {
      await pg.exec(readFileSync(resolve(process.cwd(), relPath), 'utf8'));
    }

    const db = createBarfiqDatabase(`barfiq-stock-remove-${Date.now()}`);
    const repo = new BarfiqRepository(db);
    await repo.ensureReferenceDataSeeded();

    const cloudUserId = 'bbbbbbbb-2222-4222-8222-222222222222';
    const user = await repo.upsertExternalUser({
      id: cloudUserId,
      email: 'remove@barfiq.cz',
      displayName: 'Remove Tester',
      isSystemAdmin: false,
      authMode: 'supabase',
      createdAt: '2026-12-23T08:00:00Z',
    });
    await repo.acceptLegalConsent(user.id, 'cs');
    const hh = await repo.createHousehold(user, 'Sync Household');
    const dog = await repo.createDog(user.id, {
      householdId: hh.id,
      name: 'Max',
      breedId: 'breed-border-collie',
      sex: 'MALE',
      birthDate: '2022-05-01',
      isNeutered: false,
      currentWeightKg: 20,
      targetWeightKg: 20,
      lifeStage: 'ADULT',
      activityLevel: 'NORMAL',
      bcs: 5,
      mcs: 'NORMAL',
      mealsPerDay: 2,
    });

    const locations = await db.storageLocations.where('householdId').equals(hh.id).toArray();
    const freezer = locations.find((l) => l.locationType === 'FREEZER')!;

    const lot = await repo.addStockLot(user.id, {
      householdId: hh.id,
      storageLocationId: freezer.id,
      locationType: 'FREEZER',
      refKind: 'INGREDIENT',
      refId: 'ing-beef-chuck',
      label: 'Hovězí svalovina',
      batchCode: 'REM-1',
      initialGrams: 1000,
      initialPortions: 4,
      preparedAt: '2026-12-20T00:00:00Z',
      expiresAt: '2027-06-01T23:59:59Z',
    });

    // Plan 1: feed and consume 250 g (creates immutable feedingSnapshot + CONSUMED reservation).
    const todayIso = new Date().toISOString().slice(0, 10);
    const futureIso = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const planToday = await repo.addManualPlannedMeal(user.id, {
      householdId: hh.id,
      dogId: dog.id,
      plannedDate: todayIso,
      mealSlot: 1,
      refKind: 'STOCK_LOT',
      refId: lot.id,
      label: lot.label,
      grams: 250,
    });

    const fed = await repo.logFeedingEvent(user.id, {
      householdId: hh.id,
      dogId: dog.id,
      plannedMealId: planToday.meal.id,
      fedAt: `${todayIso}T08:00:00Z`,
      items: [
        {
          refKind: 'STOCK_LOT',
          refId: lot.id,
          label: lot.label,
          grams: 250,
          stockLotId: lot.id,
        },
      ],
      notes: 'Snědeno',
      hadSafetyOverride: false,
    });

    // Plan 2: future ACTIVE reservation of 300 g on the same lot.
    const planFuture = await repo.addManualPlannedMeal(user.id, {
      householdId: hh.id,
      dogId: dog.id,
      plannedDate: futureIso,
      mealSlot: 1,
      refKind: 'STOCK_LOT',
      refId: lot.id,
      label: lot.label,
      grams: 300,
    });

    // Remove the entire remaining stock lot (750 g -> 0 g).
    const removed = await repo.removeStockLot(user.id, {
      householdId: hh.id,
      stockLotId: lot.id,
      idempotencyKey: 'remove-lot-1',
    });
    expect(removed.lot.remainingGrams).toBe(0);
    expect(removed.lot.remainingPortions).toBe(0);
    expect(removed.transaction.transactionType).toBe('ADJUSTMENT');
    expect(removed.transaction.deltaGrams).toBe(-750);
    expect(removed.releasedReservationCount).toBe(1);
    expect(removed.flaggedPlanIds).toContain(planFuture.plan.id);

    // Historical feedingSnapshot & CONSUMED reservation must be untouched.
    const snapshotAfter = await db.feedingSnapshots.get(fed.snapshot.id);
    expect(snapshotAfter?.totalGrams).toBe(250);
    const allLocks = await db.stockReservations.where('stockLotId').equals(lot.id).toArray();
    expect(allLocks.filter((r) => r.status === 'CONSUMED')).toHaveLength(1);
    expect(allLocks.filter((r) => r.status === 'RELEASED')).toHaveLength(1);
    expect(allLocks.filter((r) => r.status === 'ACTIVE')).toHaveLength(0);

    // Removed lot must be excluded from active FEFO stock list, weekly planner, and swap candidates.
    const activeStock = await repo.getUnreservedStockLots(hh.id);
    expect(activeStock.some((row) => row.lot.id === lot.id)).toBe(false);

    const ctx = await repo.buildEligibilityContext(hh.id);
    const targets = calculateDogNutritionalNeeds(dog, futureIso);
    const allLots = await db.stockLots.where('householdId').equals(hh.id).toArray();
    const plannedNext = generateWeeklyPlan({
      dog,
      targets,
      restrictions: [],
      stockLots: allLots,
      activeReservations: [],
      recentSnapshots: [],
      ctx,
      startDate: futureIso,
      days: 2,
      planId: 'plan-check-empty',
    });
    expect(plannedNext.meals.every((m) => m.items.length === 0)).toBe(true);

    const swapCandidates = getEligibleSwapCandidates({
      dog,
      restrictions: [],
      stockLots: allLots,
      activeReservations: [],
      ctx,
      mealPlanId: planFuture.plan.id,
      plannedMealId: planFuture.meal.id,
      plannedDate: futureIso,
      currentItem: planFuture.meal.items[0],
    });
    expect(swapCandidates.some((c) => c.lot.id === lot.id)).toBe(false);

    // Flush syncQueue directly into PostgreSQL 17 and verify zero failures and remaining_grams = 0 (no resurrection).
    const adapter = createPgliteSupabaseAdapter(pg);
    const transport = createSupabaseSyncTransport(adapter as never);
    const syncRes = await flushSyncQueue(db, transport);
    if (syncRes.failedCount > 0) {
      const failed = await db.syncQueue.toArray();
      throw new Error(failed.map((f) => `${f.entityTable}:${f.operation} -> ${f.lastError}`).join(' | '));
    }
    expect(syncRes.failedCount).toBe(0);

    const pgLot = await pg.query<{ remaining_grams: string; remaining_portions: number }>(
      `select remaining_grams, remaining_portions from public.stock_lots where id = $1`,
      [lot.id],
    );
    expect(Number(pgLot.rows[0].remaining_grams)).toBe(0);
    expect(pgLot.rows[0].remaining_portions).toBe(0);

    const pgSnap = await pg.query<{ count: string }>(
      `select count(*) from public.feeding_snapshots where id = $1`,
      [fed.snapshot.id],
    );
    expect(Number(pgSnap.rows[0].count)).toBe(1);

    const pgReleasedLocks = await pg.query<{ count: string }>(
      `select count(*) from public.stock_reservations where stock_lot_id = $1 and status = 'RELEASED'`,
      [lot.id],
    );
    expect(Number(pgReleasedLocks.rows[0].count)).toBe(1);

    await db.delete();
    await pg.close();
  });
});
