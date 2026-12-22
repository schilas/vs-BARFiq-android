// @vitest-environment node
// We verify the complete client-to-Supabase push pipeline by running real BarfiqRepository writes
// through flushSyncQueue + createSupabaseSyncTransport directly into PGlite (PostgreSQL 17) with all 4 migrations.
import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { describe, expect, it } from 'vitest';
import { createBarfiqDatabase } from '../../src/db/barfiqDb';
import { BarfiqRepository } from '../../src/db/repositories';
import { createSupabaseSyncTransport, flushSyncQueue } from '../../src/db/syncEngine';

const migrationFiles = [
  'supabase/migrations/20261202000001_barfiq_schema.sql',
  'supabase/migrations/20261202000002_catalog_nutrients_extension.sql',
  'supabase/migrations/20261207000001_v22_delta.sql',
  'supabase/migrations/20261222000001_rls_consent_and_custom_diet.sql',
  'supabase/migrations/20261222000002_security_rls_and_governance.sql',
  'supabase/seed.sql',
];

// We adapt PGlite into the exact SupabaseClient.from().upsert()/delete() and .rpc() surface used by syncEngine.ts.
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

describe('End-to-end client sync push to PostgreSQL 17 schema', () => {
  it('pushes every repository mutation (user, consent, household, CUSTOM dog, stock, plan RPCs, feeding RPC, health, community product) cleanly to Postgres 17', async () => {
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

    const db = createBarfiqDatabase(`barfiq-pg-contract-${Date.now()}`);
    const repo = new BarfiqRepository(db);
    await repo.ensureReferenceDataSeeded();

    // Simulate a real Supabase-authenticated user with a valid UUID.
    const cloudUserId = 'aaaaaaaa-1111-4111-8111-111111111111';
    const user = await repo.upsertExternalUser({
      id: cloudUserId,
      email: 'contract@barfiq.cz',
      displayName: 'Contract Owner',
      isSystemAdmin: false,
      authMode: 'supabase',
      createdAt: '2026-12-22T12:00:00Z',
    });

    await repo.acceptLegalConsent(user.id, 'cs');
    const hh = await repo.createHousehold(user, 'Contract Household');

    const dog = await repo.createDog(user.id, {
      householdId: hh.id,
      name: 'Nova',
      breedId: 'breed-border-collie',
      sex: 'FEMALE',
      birthDate: '2023-06-01',
      isNeutered: false,
      currentWeightKg: 19,
      targetWeightKg: 19,
      lifeStage: 'ADULT',
      activityLevel: 'NORMAL',
      bcs: 5,
      mcs: 'NORMAL',
      mealsPerDay: 2,
      dietStyle: 'CUSTOM',
      customMusclePct: 65,
      customBonePct: 15,
      customLiverPct: 5,
      customSecretingOrganPct: 5,
      customPlantPct: 10,
      customDailyKcalOverride: 1200,
      mealSlotRoutines: [{ slotNumber: 1, name: 'Rano', allowedCategories: ['MUSCLE_MEAT'] }],
    });

    await repo.addDogRestriction(user.id, {
      dogId: dog.id,
      householdId: hh.id,
      restrictionType: 'CONFIRMED_ALLERGY',
      targetKind: 'ALLERGEN_GROUP',
      ingredientId: null,
      allergenGroup: 'POULTRY',
      notes: 'Allergy',
    });

    const locations = await db.storageLocations.where('householdId').equals(hh.id).toArray();
    const freezer = locations.find((l) => l.locationType === 'FREEZER')!;

    const lot = await repo.addStockLot(user.id, {
      householdId: hh.id,
      storageLocationId: freezer.id,
      locationType: 'FREEZER',
      refKind: 'INGREDIENT',
      refId: 'ing-beef-chuck',
      label: 'Hovezi svalovina',
      batchCode: 'PG-1',
      initialGrams: 2000,
      initialPortions: 8,
      preparedAt: '2026-12-01T00:00:00Z',
      expiresAt: '2027-02-01T00:00:00Z',
    });

    const generated = await repo.generateAndSaveWeeklyPlan(user.id, dog.id, '2026-12-23', 2);
    await repo.optimizeExistingPlan(user.id, generated.plan.id);
    await repo.generateAndSaveShoppingList(user.id, generated.plan.id);

    await repo.addManualPlannedMeal(user.id, {
      householdId: hh.id,
      dogId: dog.id,
      plannedDate: '2026-12-26',
      mealSlot: 1,
      refKind: 'STOCK_LOT',
      refId: lot.id,
      label: lot.label,
      grams: 100,
    });

    await repo.createRecipe(user.id, {
      householdId: hh.id,
      name: 'Contract Mix',
      description: 'Test recipe',
      lines: [{ id: 'rl-1', refKind: 'INGREDIENT', refId: 'ing-beef-chuck', grams: 500 }],
      yieldGrams: 500,
      defaultPortions: 2,
      isPublicCommunity: false,
    });

    await repo.addWeightRecord(user.id, {
      householdId: hh.id,
      dogId: dog.id,
      recordedAt: '2026-12-22T08:00:00Z',
      weightKg: 19.2,
      bcs: 5,
      mcs: 'NORMAL',
      notes: 'Vazeni',
    });

    await repo.logFeedingEvent(user.id, {
      householdId: hh.id,
      dogId: dog.id,
      fedAt: '2026-12-22T09:00:00Z',
      items: [
        {
          refKind: 'STOCK_LOT',
          refId: lot.id,
          label: lot.label,
          grams: 250,
          stockLotId: lot.id,
        },
      ],
      notes: 'Ranni krmeni',
      hadSafetyOverride: false,
    });

    await repo.addHealthEvent(user.id, {
      householdId: hh.id,
      dogId: dog.id,
      eventType: 'VACCINATION',
      occurredAt: '2026-12-22T10:00:00Z',
      title: 'Vzteklina',
      stoolScore: null,
      severity: null,
      vaccineBatch: 'VAC-99',
      nextDueDate: '2027-12-22',
      notes: 'OK',
    });

    const product = await repo.submitCommunityProduct(user.id, {
      brand: 'ContractBarf',
      nameCs: 'Hovezi ciste',
      nameEn: 'Pure Beef',
      itemType: 'BARF_MIX',
      isCompositionComplete: true,
      lines: [
        {
          id: 'l-1',
          ingredientId: 'ing-beef-chuck',
          rawLabelText: 'Hovezi 100%',
          percentage: 100,
          hasGenericDeclaration: false,
        },
      ],
      nutrientsPer100g: { energy_kcal: 180, protein_g: 19, fat_g: 11 },
      functionalTags: [],
      labelPhotoDataUrl: null,
      labelPhotoStoragePath: null,
    });

    await repo.updateCommunityProductComposition(user.id, product.id, {
      isCompositionComplete: true,
      lines: [
        {
          id: 'l-2',
          ingredientId: 'ing-beef-chuck',
          rawLabelText: 'Hovezi 100% v2',
          percentage: 100,
          hasGenericDeclaration: false,
        },
      ],
      nutrientsPer100g: { energy_kcal: 190, protein_g: 20, fat_g: 11 },
      functionalTags: [],
    });

    // Drain the ENTIRE syncQueue directly into PostgreSQL 17!
    const adapter = createPgliteSupabaseAdapter(pg);
    const transport = createSupabaseSyncTransport(adapter as never);
    const result = await flushSyncQueue(db, transport);

    if (result.failedCount > 0) {
      const failedItems = await db.syncQueue.toArray();
      throw new Error(
        `Sync failures (${result.failedCount}): ${failedItems.map((i) => `${i.entityTable}:${i.operation} -> ${i.lastError}`).join(' | ')}`,
      );
    }

    expect(result.failedCount).toBe(0);
    expect(result.remainingQueueCount).toBe(0);
    expect(result.syncedCount).toBeGreaterThan(10);

    // Confirm data actually landed in PostgreSQL 17 tables!
    const pgCheck = await pg.query<{
      dogs: string;
      dog_versions: string;
      weights: string;
      stock_lots: string;
      stock_txs: string;
      planned_meals: string;
      reservations: string;
      feedings: string;
      snapshots: string;
      shopping_lists: string;
      recipes: string;
      recipe_versions: string;
      health: string;
      catalog: string;
      comp_versions: string;
    }>(`
      select
        (select count(*) from public.dogs where id = '${dog.id}' and diet_style = 'CUSTOM' and custom_daily_kcal_override = 1200) as dogs,
        (select count(*) from public.dog_profile_versions where dog_id = '${dog.id}') as dog_versions,
        (select count(*) from public.weight_records where dog_id = '${dog.id}') as weights,
        (select count(*) from public.stock_lots where id = '${lot.id}' and remaining_grams = 1750) as stock_lots,
        (select count(*) from public.stock_transactions where stock_lot_id = '${lot.id}') as stock_txs,
        (select count(*) from public.planned_meals where dog_id = '${dog.id}') as planned_meals,
        (select count(*) from public.stock_reservations where meal_plan_id = '${generated.plan.id}') as reservations,
        (select count(*) from public.feeding_events where dog_id = '${dog.id}') as feedings,
        (select count(*) from public.feeding_snapshots where dog_id = '${dog.id}') as snapshots,
        (select count(*) from public.shopping_lists where household_id = '${hh.id}') as shopping_lists,
        (select count(*) from public.recipes where household_id = '${hh.id}') as recipes,
        (select count(*) from public.recipe_versions rv join public.recipes r on r.id = rv.recipe_id where r.household_id = '${hh.id}') as recipe_versions,
        (select count(*) from public.health_events where dog_id = '${dog.id}' and vaccine_batch = 'VAC-99') as health,
        (select count(*) from public.catalog_items where id = '${product.id}') as catalog,
        (select count(*) from public.product_composition_versions where catalog_item_id = '${product.id}') as comp_versions;
    `);
    expect(Number(pgCheck.rows[0].dogs)).toBe(1);
    expect(Number(pgCheck.rows[0].dog_versions)).toBeGreaterThanOrEqual(2);
    expect(Number(pgCheck.rows[0].weights)).toBeGreaterThanOrEqual(2);
    expect(Number(pgCheck.rows[0].stock_lots)).toBe(1);
    expect(Number(pgCheck.rows[0].stock_txs)).toBeGreaterThanOrEqual(2);
    expect(Number(pgCheck.rows[0].planned_meals)).toBeGreaterThan(0);
    expect(Number(pgCheck.rows[0].reservations)).toBeGreaterThan(0);
    expect(Number(pgCheck.rows[0].feedings)).toBe(1);
    expect(Number(pgCheck.rows[0].snapshots)).toBe(1);
    expect(Number(pgCheck.rows[0].shopping_lists)).toBeGreaterThanOrEqual(1);
    expect(Number(pgCheck.rows[0].recipes)).toBe(1);
    expect(Number(pgCheck.rows[0].recipe_versions)).toBe(1);
    expect(Number(pgCheck.rows[0].health)).toBe(1);
    expect(Number(pgCheck.rows[0].catalog)).toBe(1);
    expect(Number(pgCheck.rows[0].comp_versions)).toBe(2);

    await db.delete();
    await pg.close();
  });
});
