// @vitest-environment node
// We execute the real Supabase PostgreSQL migration and seed SQL inside PGlite (Postgres 17 WASM)
// to verify RLS enablement, immutable snapshots, 3-vote community verification, and idempotent stock deductions.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { describe, expect, it } from 'vitest';

const migrationSql = readFileSync(
  resolve(process.cwd(), 'supabase/migrations/20261202000001_barfiq_schema.sql'),
  'utf8',
);
const catalogExtMigrationSql = readFileSync(
  resolve(process.cwd(), 'supabase/migrations/20261202000002_catalog_nutrients_extension.sql'),
  'utf8',
);
const v22DeltaMigrationSql = readFileSync(
  resolve(process.cwd(), 'supabase/migrations/20261207000001_v22_delta.sql'),
  'utf8',
);
const p1ConsentAndCustomDietMigrationSql = readFileSync(
  resolve(process.cwd(), 'supabase/migrations/20261222000001_rls_consent_and_custom_diet.sql'),
  'utf8',
);
const securityRlsGovernanceMigrationSql = readFileSync(
  resolve(process.cwd(), 'supabase/migrations/20261222000002_security_rls_and_governance.sql'),
  'utf8',
);
const approveSeededCatalogMigrationSql = readFileSync(
  resolve(process.cwd(), 'supabase/migrations/20261223000001_approve_initial_seeded_catalog.sql'),
  'utf8',
);
const fixVenisonCanMigrationSql = readFileSync(
  resolve(process.cwd(), 'supabase/migrations/20261223000002_fix_venison_can_verifiability.sql'),
  'utf8',
);
const seedSql = readFileSync(resolve(process.cwd(), 'supabase/seed.sql'), 'utf8');

describe('Supabase PostgreSQL 17 schema, triggers, and RLS verification', () => {
  it('applies full migration + seed, enables RLS on all public tables, and enforces triggers & idempotency', async () => {
    const pg = new PGlite();

    // Provide lightweight Supabase auth.uid() and roles stub so full RLS policies also compile cleanly.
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

    await pg.exec(migrationSql);
    await pg.exec(catalogExtMigrationSql);
    await pg.exec(v22DeltaMigrationSql);
    await pg.exec(p1ConsentAndCustomDietMigrationSql);
    await pg.exec(securityRlsGovernanceMigrationSql);
    await pg.exec(seedSql);

    // Simulate legacy pending rows on seeded items plus a user-submitted pending item before running the backfill migration.
    await pg.exec(`
      do $$ begin
        perform set_config('barfiq.internal_verification', 'on', true);
        update public.ingredients set is_verified_base = false where id = 'ing-beef-chuck';
        update public.catalog_items set verification_status = 'PENDING_REVIEW', confirmation_count = 0
          where slug in ('cat-poultry-blend-pending', 'cat-incomplete-derivatives-can');
        insert into public.catalog_items (slug, brand, name_cs, name_en, item_type, verification_status, confirmation_count)
          values (null, 'UserBrand', 'Komunitni navrh', 'Community draft', 'BARF_MIX', 'PENDING_REVIEW', 0);
      end $$;
    `);

    await pg.exec(approveSeededCatalogMigrationSql);
    await pg.exec(approveSeededCatalogMigrationSql);
    await pg.exec(fixVenisonCanMigrationSql);
    await pg.exec(fixVenisonCanMigrationSql);

    const venisonFixCheck = await pg.query<{
      is_unverifiable: boolean;
      has_complete_version: boolean;
    }>(`
      select
        ci.is_unverifiable,
        exists (
          select 1 from public.product_composition_versions pcv
          where pcv.catalog_item_id = ci.id and pcv.is_composition_complete = true
        ) as has_complete_version
      from public.catalog_items ci
      where ci.slug = 'cat-imp-konzerva-zverina-100';
    `);
    expect(venisonFixCheck.rows[0].is_unverifiable).toBe(false);
    expect(venisonFixCheck.rows[0].has_complete_version).toBe(true);

    const approvalCheck = await pg.query<{
      unverified_seeded_ingredients: string;
      unverified_seeded_catalog: string;
      incomplete_still_unverifiable: boolean;
      user_draft_status: string;
    }>(`
      select
        (select count(*) from public.ingredients where is_verified_base is distinct from true) as unverified_seeded_ingredients,
        (select count(*) from public.catalog_items where slug is not null and (verification_status <> 'VERIFIED' or confirmation_count < 3)) as unverified_seeded_catalog,
        (select is_unverifiable from public.catalog_items where slug = 'cat-incomplete-derivatives-can') as incomplete_still_unverifiable,
        (select verification_status from public.catalog_items where brand = 'UserBrand' and slug is null limit 1) as user_draft_status;
    `);
    expect(Number(approvalCheck.rows[0].unverified_seeded_ingredients)).toBe(0);
    expect(Number(approvalCheck.rows[0].unverified_seeded_catalog)).toBe(0);
    expect(approvalCheck.rows[0].incomplete_still_unverifiable).toBe(true);
    expect(approvalCheck.rows[0].user_draft_status).toBe('PENDING_REVIEW');

    await pg.exec(`delete from public.catalog_items where brand = 'UserBrand' and slug is null;`);

    // Capture row counts after first seed, then re-run seedSql to prove 100% idempotency (zero duplicates).
    const countsFirst = await pg.query<{
      allergens: string;
      breeds: string;
      nutrients: string;
      tags: string;
      ingredients: string;
      catalog_items: string;
      unverifiable: string;
    }>(`
      select
        (select count(*) from public.allergen_groups) as allergens,
        (select count(*) from public.dog_breeds) as breeds,
        (select count(*) from public.nutrients) as nutrients,
        (select count(*) from public.functional_tags) as tags,
        (select count(*) from public.ingredients) as ingredients,
        (select count(*) from public.catalog_items) as catalog_items,
        (select count(*) from public.catalog_items where is_unverifiable = true) as unverifiable;
    `);
    await pg.exec(seedSql);
    const countsSecond = await pg.query<{
      allergens: string;
      breeds: string;
      nutrients: string;
      tags: string;
      ingredients: string;
      catalog_items: string;
      unverifiable: string;
    }>(`
      select
        (select count(*) from public.allergen_groups) as allergens,
        (select count(*) from public.dog_breeds) as breeds,
        (select count(*) from public.nutrients) as nutrients,
        (select count(*) from public.functional_tags) as tags,
        (select count(*) from public.ingredients) as ingredients,
        (select count(*) from public.catalog_items) as catalog_items,
        (select count(*) from public.catalog_items where is_unverifiable = true) as unverifiable;
    `);
    expect(countsSecond.rows[0]).toEqual(countsFirst.rows[0]);
    expect(Number(countsSecond.rows[0].nutrients)).toBeGreaterThanOrEqual(33);
    expect(Number(countsSecond.rows[0].tags)).toBeGreaterThanOrEqual(8);
    expect(Number(countsSecond.rows[0].ingredients)).toBeGreaterThanOrEqual(60);
    expect(Number(countsSecond.rows[0].catalog_items)).toBeGreaterThanOrEqual(65);
    expect(Number(countsSecond.rows[0].unverifiable)).toBeGreaterThanOrEqual(55);

    // 1. Every public table must have Row-Level Security enabled.
    const rlsCheck = await pg.query<{ relname: string; relrowsecurity: boolean }>(`
      select c.relname, c.relrowsecurity
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r'
      order by c.relname;
    `);
    expect(rlsCheck.rows.length).toBeGreaterThanOrEqual(34);
    for (const row of rlsCheck.rows) {
      expect(row.relrowsecurity, `RLS must be enabled on public.${row.relname}`).toBe(true);
    }

    // 2. Seed users, household, dog, stock lot, and community product.
    const u1 = '11111111-1111-4111-8111-111111111111';
    const u2 = '22222222-2222-4222-8222-222222222222';
    const u3 = '33333333-3333-4333-8333-333333333333';
    const u4 = '44444444-4444-4444-8444-444444444444';
    const hhId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    const dogId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
    const locId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
    const lotId = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
    const feedId = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
    const catId = 'ffffffff-ffff-4fff-8fff-ffffffffffff';

    await pg.exec(`
      insert into public.users (id, email, display_name) values
        ('${u1}', 'owner@barfiq.cz', 'Jana'),
        ('${u2}', 'voter1@barfiq.cz', 'Petr'),
        ('${u3}', 'voter2@barfiq.cz', 'Klara'),
        ('${u4}', 'voter3@barfiq.cz', 'Tomas');
      insert into public.households (id, name, created_by_user_id) values ('${hhId}', 'Domacnost', '${u1}');
      insert into public.household_members (household_id, user_id, role) values ('${hhId}', '${u1}', 'OWNER');
      insert into public.dogs (id, household_id, name, breed_id, sex, birth_date, current_weight_kg, target_weight_kg, life_stage, activity_level, bcs, mcs)
        values ('${dogId}', '${hhId}', 'Argo', 'breed-border-collie', 'MALE', '2023-06-01', 20, 20, 'ADULT', 'NORMAL', 5, 'NORMAL');
      insert into public.storage_locations (id, household_id, name, location_type) values ('${locId}', '${hhId}', 'Mrazak', 'FREEZER');
      insert into public.stock_lots (id, household_id, storage_location_id, location_type, ref_kind, ref_id, label, batch_code, initial_grams, remaining_grams, initial_portions, remaining_portions, expires_at)
        values ('${lotId}', '${hhId}', '${locId}', 'FREEZER', 'INGREDIENT', 'ing-beef-chuck', 'Hovezi davka', 'B-1', 1000, 1000, 4, 4, now() + interval '30 days');
      insert into public.feeding_events (id, household_id, dog_id, client_operation_id, fed_at, logged_by_user_id)
        values ('${feedId}', '${hhId}', '${dogId}', 'op-idem-001', now(), '${u1}');
      insert into public.feeding_snapshots (feeding_event_id, household_id, dog_id, engine_version, total_grams, eligibility_status_at_feeding, nutrients_known_total_json, frozen_items_json)
        values ('${feedId}', '${hhId}', '${dogId}', '2.0.0', 250, 'SUITABLE', '{}'::jsonb, '[]'::jsonb);
    `);

    // 3. Verify feeding_snapshots and entity version immutability triggers reject UPDATE.
    await expect(
      pg.exec(`update public.feeding_snapshots set total_grams = 999 where feeding_event_id = '${feedId}';`),
    ).rejects.toThrow(/immutable/i);

    await pg.exec(`
      insert into public.dog_profile_versions (dog_id, household_id, version_number, weight_kg, target_weight_kg, life_stage, activity_level, bcs, mcs, is_neutered, calculated_mer_kcal, calculated_daily_grams)
      values ('${dogId}', '${hhId}', 1, 20, 20, 'ADULT', 'NORMAL', 5, 'NORMAL', false, 1100, 680);
    `);
    await expect(
      pg.exec(`update public.dog_profile_versions set weight_kg = 40 where dog_id = '${dogId}' and version_number = 1;`),
    ).rejects.toThrow(/immutable/i);

    // 4. Verify idempotent stock deduction RPC deducts 250g ONCE even when replayed 3 times (DoD #8).
    const r1 = await pg.query<{ applied: boolean }>(
      `select public.apply_feeding_with_stock_deduction('${hhId}', '${lotId}', 'op-idem-001', 250, 1, '${feedId}', '${u1}') as applied;`,
    );
    const r2 = await pg.query<{ applied: boolean }>(
      `select public.apply_feeding_with_stock_deduction('${hhId}', '${lotId}', 'op-idem-001', 250, 1, '${feedId}', '${u1}') as applied;`,
    );
    const r3 = await pg.query<{ applied: boolean }>(
      `select public.apply_feeding_with_stock_deduction('${hhId}', '${lotId}', 'op-idem-001', 250, 1, '${feedId}', '${u1}') as applied;`,
    );
    expect(r1.rows[0].applied).toBe(true);
    expect(r2.rows[0].applied).toBe(false);
    expect(r3.rows[0].applied).toBe(false);

    const lotAfter = await pg.query<{ remaining_grams: string; remaining_portions: number }>(
      `select remaining_grams, remaining_portions from public.stock_lots where id = '${lotId}';`,
    );
    expect(Number(lotAfter.rows[0].remaining_grams)).toBe(750);
    expect(lotAfter.rows[0].remaining_portions).toBe(3);

    // 4b. Verify real-time stock reservation RPC prevents double-booking beyond AvailableStock (750g remaining).
    const planAId = '12121212-1212-4121-8121-121212121212';
    const planBId = '23232323-2323-4232-8232-232323232323';
    await pg.exec(`
      insert into public.meal_plans (id, household_id, dog_id, title, start_date, end_date, mode) values
        ('${planAId}', '${hhId}', '${dogId}', 'Plan A', '2026-12-08', '2026-12-14', 'AUTO_GENERATE'),
        ('${planBId}', '${hhId}', '${dogId}', 'Plan B', '2026-12-08', '2026-12-14', 'AUTO_GENERATE');
    `);
    const lockOk = await pg.query<{ ok: boolean }>(
      `select public.reserve_stock_for_plan('${hhId}', '${lotId}', '${planAId}', '${dogId}', 600, 'lock-a-1', now() + interval '7 days') as ok;`,
    );
    expect(lockOk.rows[0].ok).toBe(true);
    // Attempting to reserve 200g more when only 150g remain unreserved MUST fail!
    await expect(
      pg.query(
        `select public.reserve_stock_for_plan('${hhId}', '${lotId}', '${planBId}', '${dogId}', 200, 'lock-b-1', now() + interval '7 days') as ok;`,
      ),
    ).rejects.toThrow(/STOCK_RESERVATION_CONFLICT/i);

    // 5. Verify community verification trigger: rejects self-vote and promotes on 3rd independent vote (DoD #6).
    await pg.exec(`
      insert into public.catalog_items (id, brand, name_cs, name_en, item_type, created_by_user_id)
      values ('${catId}', 'BarfCZ', 'Hovezi mix', 'Beef mix', 'BARF_MIX', '${u1}');
    `);

    await expect(
      pg.exec(`insert into public.community_verifications (catalog_item_id, user_id) values ('${catId}', '${u1}');`),
    ).rejects.toThrow(/self-verify/i);

    await pg.exec(`insert into public.community_verifications (catalog_item_id, user_id) values ('${catId}', '${u2}');`);
    await pg.exec(`insert into public.community_verifications (catalog_item_id, user_id) values ('${catId}', '${u3}');`);

    const midStatus = await pg.query<{ verification_status: string; confirmation_count: number }>(
      `select verification_status, confirmation_count from public.catalog_items where id = '${catId}';`,
    );
    expect(midStatus.rows[0].verification_status).toBe('PENDING_REVIEW');
    expect(midStatus.rows[0].confirmation_count).toBe(2);

    await pg.exec(`insert into public.community_verifications (catalog_item_id, user_id) values ('${catId}', '${u4}');`);

    const finalStatus = await pg.query<{ verification_status: string; confirmation_count: number }>(
      `select verification_status, confirmation_count from public.catalog_items where id = '${catId}';`,
    );
    expect(finalStatus.rows[0].verification_status).toBe('VERIFIED');
    expect(finalStatus.rows[0].confirmation_count).toBe(3);

    // 6. Verify P1 RLS legal consent parity on all 7 operational tables in WITH CHECK policies.
    const consentGatedTables = [
      'stock_lots',
      'stock_transactions',
      'stock_reservations',
      'shopping_lists',
      'shopping_items',
      'weight_records',
      'health_events',
    ];
    const policyRes = await pg.query<{ tablename: string; with_check: string | null }>(`
      select tablename, with_check
      from pg_policies
      where schemaname = 'public'
        and tablename = any($1::text[]);
    `, [consentGatedTables]);

    for (const tbl of consentGatedTables) {
      const match = policyRes.rows.find((r) => r.tablename === tbl);
      expect(match, `Missing RLS policy on public.${tbl}`).toBeDefined();
      expect(match?.with_check ?? '').toMatch(/has_accepted_legal_consent/i);
    }

    // 7. Verify P2 CUSTOM diet style and manual macro/kcal override columns on dogs & dog_profile_versions.
    const customDogId = '77777777-7777-4777-8777-777777777777';
    await pg.exec(`
      insert into public.dogs (
        id, household_id, name, breed_id, sex, birth_date, current_weight_kg, target_weight_kg,
        life_stage, activity_level, bcs, mcs, diet_style,
        custom_muscle_pct, custom_bone_pct, custom_liver_pct, custom_secreting_organ_pct, custom_plant_pct,
        custom_daily_kcal_override
      )
      values (
        '${customDogId}', '${hhId}', 'CustomDog', 'breed-border-collie', 'FEMALE', '2024-01-01', 18, 18,
        'ADULT', 'NORMAL', 5, 'NORMAL', 'CUSTOM',
        65, 15, 5, 5, 10, 950
      );
    `);
    const customDogRow = await pg.query<{ diet_style: string; custom_daily_kcal_override: string }>(
      `select diet_style, custom_daily_kcal_override from public.dogs where id = '${customDogId}';`,
    );
    expect(customDogRow.rows[0].diet_style).toBe('CUSTOM');
    expect(Number(customDogRow.rows[0].custom_daily_kcal_override)).toBe(950);

    await expect(
      pg.exec(`update public.dogs set diet_style = 'INVALID_STYLE' where id = '${customDogId}';`),
    ).rejects.toThrow();

    // 8. Runtime authenticated RLS verification (TEST-1 + SEC-1, SEC-2, SEC-3, SEC-5, SEC-7, SEC-8)
    // We execute real queries as PostgreSQL role "authenticated" with request.jwt.claim.sub set so RLS is enforced live.
    const adminUser = '55555555-5555-4555-8555-555555555555';
    const outsiderUser = '66666666-6666-4666-8666-666666666666';
    const unconsentedUser = '88888888-8888-4888-8888-888888888888';

    await pg.exec(`
      insert into public.users (id, email, display_name) values
        ('${adminUser}', 'admin@barfiq.cz', 'Household Admin'),
        ('${outsiderUser}', 'outsider@barfiq.cz', 'Outsider'),
        ('${unconsentedUser}', 'noconsent@barfiq.cz', 'NoConsent');
      insert into public.user_legal_consents (user_id, consent_version, consent_text_hash, locale) values
        ('${u1}', '2026-10-v2.0', 'hash-u1', 'cs'),
        ('${adminUser}', '2026-10-v2.0', 'hash-admin', 'cs'),
        ('${outsiderUser}', '2026-10-v2.0', 'hash-out', 'cs');
      insert into public.household_members (household_id, user_id, role) values
        ('${hhId}', '${adminUser}', 'ADMIN'),
        ('${hhId}', '${unconsentedUser}', 'MEMBER');
    `);

    const runAsAuthenticated = async <T = Record<string, unknown>>(
      uid: string,
      sql: string,
    ): Promise<{ rows: T[] }> => {
      await pg.exec('begin;');
      try {
        await pg.exec(`set local role authenticated;`);
        await pg.query(`select set_config('request.jwt.claim.sub', $1, true);`, [uid]);
        const res = await pg.query<T>(sql);
        await pg.exec('commit;');
        return res;
      } catch (err) {
        await pg.exec('rollback;');
        throw err;
      }
    };

    // SEC-1: Product creator cannot self-verify catalog_items via UPDATE.
    const selfVerifyItemId = '99999999-9999-4999-8999-999999999999';
    await runAsAuthenticated(
      u1,
      `insert into public.catalog_items (id, brand, name_cs, name_en, item_type, created_by_user_id)
       values ('${selfVerifyItemId}', 'EvilBrand', 'Fake', 'Fake', 'BARF_MIX', '${u1}');`,
    );
    await expect(
      runAsAuthenticated(
        u1,
        `update public.catalog_items set verification_status = 'VERIFIED', confirmation_count = 3 where id = '${selfVerifyItemId}';`,
      ),
    ).rejects.toThrow(/verification state/i);

    // SEC-2: Household ADMIN cannot promote self to OWNER, promote a MEMBER to OWNER, or delete OWNER.
    const selfPromoteRes = await runAsAuthenticated(
      adminUser,
      `update public.household_members set role = 'OWNER' where household_id = '${hhId}' and user_id = '${adminUser}' returning id;`,
    );
    expect(selfPromoteRes.rows).toHaveLength(0);
    await expect(
      runAsAuthenticated(
        adminUser,
        `update public.household_members set role = 'OWNER' where household_id = '${hhId}' and user_id = '${unconsentedUser}';`,
      ),
    ).rejects.toThrow(/row-level security/i);
    const delOwnerRes = await runAsAuthenticated(
      adminUser,
      `delete from public.household_members where household_id = '${hhId}' and user_id = '${u1}' returning id;`,
    );
    expect(delOwnerRes.rows).toHaveLength(0);

    // SEC-3: Outsider cannot inject a composition version into another user's catalog item.
    await expect(
      runAsAuthenticated(
        outsiderUser,
        `insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, created_by_user_id)
         values ('${selfVerifyItemId}', 2, true, '${outsiderUser}');`,
      ),
    ).rejects.toThrow(/row-level security/i);

    // SEC-7: Authenticated member cannot delete feeding_events (protecting feeding_snapshots) or spoof logged_by_user_id.
    const delFeedRes = await runAsAuthenticated(
      u1,
      `delete from public.feeding_events where id = '${feedId}' returning id;`,
    );
    expect(delFeedRes.rows).toHaveLength(0);
    await expect(
      runAsAuthenticated(
        adminUser,
        `insert into public.feeding_events (household_id, dog_id, client_operation_id, fed_at, logged_by_user_id)
         values ('${hhId}', '${dogId}', 'spoof-op-1', now(), '${u1}');`,
      ),
    ).rejects.toThrow(/row-level security/i);

    // SEC-8: Unconsented household member cannot write to storage_locations or planned_meals.
    await expect(
      runAsAuthenticated(
        unconsentedUser,
        `insert into public.storage_locations (household_id, name, location_type)
         values ('${hhId}', 'Unauthorized Freezer', 'FREEZER');`,
      ),
    ).rejects.toThrow(/row-level security/i);
    await expect(
      runAsAuthenticated(
        unconsentedUser,
        `insert into public.planned_meals (meal_plan_id, dog_id, planned_date, meal_slot)
         values ('${planAId}', '${dogId}', '2026-12-10', 1);`,
      ),
    ).rejects.toThrow(/row-level security/i);

    // Cross-household isolation: outsider sees 0 dogs from hhId.
    const outsiderDogs = await runAsAuthenticated(
      outsiderUser,
      `select id from public.dogs where household_id = '${hhId}';`,
    );
    expect(outsiderDogs.rows).toHaveLength(0);

    // SEC-5: Email-bound invitation redemption RPC rejects wrong email and accepts matching email.
    await pg.exec(`
      insert into public.invitations (household_id, invited_email, role, invite_code, created_by_user_id, expires_at)
      values ('${hhId}', 'outsider@barfiq.cz', 'MEMBER', 'BARF-SECURE-TOKEN-1', '${u1}', now() + interval '7 days');
    `);
    await expect(
      runAsAuthenticated(u2, `select public.redeem_household_invitation('BARF-SECURE-TOKEN-1');`),
    ).rejects.toThrow(/email does not match/i);
    const redeemed = await runAsAuthenticated<{ redeem_household_invitation: string }>(
      outsiderUser,
      `select public.redeem_household_invitation('BARF-SECURE-TOKEN-1');`,
    );
    expect(redeemed.rows[0].redeem_household_invitation).toBeTruthy();

    await pg.close();
  });
});
