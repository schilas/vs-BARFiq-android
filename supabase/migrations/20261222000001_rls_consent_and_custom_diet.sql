-- We align Row-Level Security legal consent gates across all operational tables and add schema support
-- for the CUSTOM diet style plus optional manual macro percentage and daily calorie overrides.
-- Source: https://supabase.com/docs/guides/database/postgres/row-level-security

-- ============================================================================
-- 1. P1: RLS LEGAL CONSENT PARITY ON OPERATIONAL TABLES
-- ============================================================================
-- Just like dogs, meal plans, and feeding logs, every household inventory, shopping, weight, and health
-- write requires both household membership AND an accepted legal liability waiver.

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated')
     and exists (
       select 1
       from pg_proc p
       join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'auth' and p.proname = 'uid'
     ) then

    drop policy if exists "stock_lots_household_access" on public.stock_lots;
    create policy "stock_lots_household_access" on public.stock_lots for all to authenticated
      using (private.is_household_member(household_id))
      with check (private.is_household_member(household_id) and private.has_accepted_legal_consent());

    drop policy if exists "stock_tx_household_access" on public.stock_transactions;
    create policy "stock_tx_household_access" on public.stock_transactions for all to authenticated
      using (private.is_household_member(household_id))
      with check (private.is_household_member(household_id) and private.has_accepted_legal_consent());

    drop policy if exists "stock_reservations_household_access" on public.stock_reservations;
    create policy "stock_reservations_household_access" on public.stock_reservations for all to authenticated
      using (private.is_household_member(household_id))
      with check (private.is_household_member(household_id) and private.has_accepted_legal_consent());

    drop policy if exists "shopping_lists_household_access" on public.shopping_lists;
    create policy "shopping_lists_household_access" on public.shopping_lists for all to authenticated
      using (private.is_household_member(household_id))
      with check (private.is_household_member(household_id) and private.has_accepted_legal_consent());

    drop policy if exists "shopping_items_household_access" on public.shopping_items;
    create policy "shopping_items_household_access" on public.shopping_items for all to authenticated
      using (private.is_household_member(household_id))
      with check (private.is_household_member(household_id) and private.has_accepted_legal_consent());

    drop policy if exists "weight_records_household_access" on public.weight_records;
    create policy "weight_records_household_access" on public.weight_records for all to authenticated
      using (private.is_household_member(household_id))
      with check (private.is_household_member(household_id) and private.has_accepted_legal_consent());

    drop policy if exists "health_events_household_access" on public.health_events;
    create policy "health_events_household_access" on public.health_events for all to authenticated
      using (private.is_household_member(household_id))
      with check (private.is_household_member(household_id) and private.has_accepted_legal_consent());
  end if;
end $$;

-- ============================================================================
-- 2. P2: CUSTOM DIET STYLE & MANUAL MACRO / KCAL OVERRIDES
-- ============================================================================
-- We widen the diet_style rule on dogs to include CUSTOM and add optional manual macro percentages
-- and calorie overrides to both dogs and immutable dog_profile_versions.

do $$
declare
  v_conname text;
begin
  for v_conname in
    select conname
    from pg_constraint
    where conrelid = 'public.dogs'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%diet_style%'
  loop
    execute format('alter table public.dogs drop constraint %I', v_conname);
  end loop;
end $$;

alter table public.dogs
  add constraint dogs_diet_style_check
    check (diet_style in ('BARF_CLASSIC', 'PREY_80_10_10', 'MONOPROTEIN', 'CUSTOM')),
  add column if not exists custom_muscle_pct numeric(5,2)
    check (custom_muscle_pct is null or (custom_muscle_pct >= 0 and custom_muscle_pct <= 100)),
  add column if not exists custom_bone_pct numeric(5,2)
    check (custom_bone_pct is null or (custom_bone_pct >= 0 and custom_bone_pct <= 100)),
  add column if not exists custom_liver_pct numeric(5,2)
    check (custom_liver_pct is null or (custom_liver_pct >= 0 and custom_liver_pct <= 100)),
  add column if not exists custom_secreting_organ_pct numeric(5,2)
    check (custom_secreting_organ_pct is null or (custom_secreting_organ_pct >= 0 and custom_secreting_organ_pct <= 100)),
  add column if not exists custom_plant_pct numeric(5,2)
    check (custom_plant_pct is null or (custom_plant_pct >= 0 and custom_plant_pct <= 100)),
  add column if not exists custom_daily_kcal_override numeric(8,2)
    check (custom_daily_kcal_override is null or (custom_daily_kcal_override >= 100 and custom_daily_kcal_override <= 15000));

alter table public.dog_profile_versions
  add column if not exists custom_muscle_pct numeric(5,2),
  add column if not exists custom_bone_pct numeric(5,2),
  add column if not exists custom_liver_pct numeric(5,2),
  add column if not exists custom_secreting_organ_pct numeric(5,2),
  add column if not exists custom_plant_pct numeric(5,2),
  add column if not exists custom_daily_kcal_override numeric(8,2);
