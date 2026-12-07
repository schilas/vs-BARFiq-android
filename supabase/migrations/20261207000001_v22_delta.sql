-- We add BARFiq v2.2 Delta schema extensions: granular EPA/DHA nutrients, immutable version triggers,
-- diet styles & custom meal slots, real-time stock reservations, and expanded health tracking fields.
-- Source: https://supabase.com/docs/guides/database/postgres/row-level-security

-- ============================================================================
-- 1. GRANULAR NUTRITION: EPA & DHA OMEGA-3 NUTRIENTS
-- ============================================================================

insert into public.nutrients (key, nutrient_group, unit, symbol, name_cs, name_en)
values
  ('epa_mg', 'FATTY_ACID', 'mg', 'EPA', 'EPA (eikosapentaenová)', 'EPA (Eicosapentaenoic acid)'),
  ('dha_mg', 'FATTY_ACID', 'mg', 'DHA', 'DHA (dokosahexaenová)', 'DHA (Docosahexaenoic acid)')
on conflict (key) do update
set name_cs = excluded.name_cs,
    name_en = excluded.name_en,
    unit = excluded.unit,
    symbol = excluded.symbol;

insert into public.nutrient_reference_rules (
  nutrient_key, life_stage, per_1000_kcal_min, per_1000_kcal_recommended, per_1000_kcal_safe_max, rule_version
)
values
  ('epa_mg', 'ADULT', 55, 175, 1400, '2.0.0-fediaf-2024'),
  ('epa_mg', 'PUPPY_GROWING', 60, 180, 1400, '2.0.0-fediaf-2024'),
  ('dha_mg', 'ADULT', 55, 175, 1400, '2.0.0-fediaf-2024'),
  ('dha_mg', 'PUPPY_GROWING', 70, 220, 1400, '2.0.0-fediaf-2024')
on conflict (nutrient_key, life_stage, rule_version) do nothing;

-- ============================================================================
-- 2. DATA IMMUTABILITY: SNAPSHOT METADATA & VERSION LOCK TRIGGERS
-- ============================================================================

alter table public.feeding_snapshots
  add column if not exists ca_to_p_ratio numeric(6,2),
  add column if not exists protein_grams_by_group_json jsonb not null default '{}'::jsonb,
  add column if not exists entity_version_refs_json jsonb not null default '{}'::jsonb;

-- We lock dog profile versions, recipe versions, and product composition versions against silent edits
-- while permitting idempotent no-op seed upserts that keep every field identical.
create or replace function public.prevent_immutable_version_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if to_jsonb(new) - 'created_at' is distinct from to_jsonb(old) - 'created_at' then
    raise exception 'Versioned entity rows in % are immutable; insert a new version instead', tg_table_name;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_dog_profile_versions_immutable on public.dog_profile_versions;
create trigger trg_dog_profile_versions_immutable
  before update on public.dog_profile_versions
  for each row execute function public.prevent_immutable_version_mutation();

drop trigger if exists trg_recipe_versions_immutable on public.recipe_versions;
create trigger trg_recipe_versions_immutable
  before update on public.recipe_versions
  for each row execute function public.prevent_immutable_version_mutation();

drop trigger if exists trg_product_composition_versions_immutable on public.product_composition_versions;
create trigger trg_product_composition_versions_immutable
  before update on public.product_composition_versions
  for each row execute function public.prevent_immutable_version_mutation();

-- ============================================================================
-- 3. DIET STYLES (PREY 80/10/10, MONOPROTEIN) & CUSTOM MEAL SLOT ROUTINES
-- ============================================================================

alter table public.dogs
  add column if not exists diet_style text not null default 'BARF_CLASSIC'
    check (diet_style in ('BARF_CLASSIC', 'PREY_80_10_10', 'MONOPROTEIN')),
  add column if not exists monoprotein_source text references public.allergen_groups(id),
  add column if not exists meal_slot_routines_json jsonb not null default '[]'::jsonb;

alter table public.dog_profile_versions
  add column if not exists diet_style text not null default 'BARF_CLASSIC',
  add column if not exists monoprotein_source text,
  add column if not exists meal_slot_routines_json jsonb not null default '[]'::jsonb;

alter table public.planned_meals
  add column if not exists slot_name text;

-- ============================================================================
-- 4. INVENTORY-DRIVEN PLANNING: REAL-TIME STOCK RESERVATION LOCKS
-- ============================================================================

create table if not exists public.stock_reservations (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  stock_lot_id uuid not null references public.stock_lots(id) on delete cascade,
  meal_plan_id uuid not null references public.meal_plans(id) on delete cascade,
  planned_meal_id uuid references public.planned_meals(id) on delete set null,
  dog_id uuid not null references public.dogs(id) on delete cascade,
  reserved_grams numeric(10,2) not null check (reserved_grams > 0),
  status text not null default 'ACTIVE' check (status in ('ACTIVE', 'CONSUMED', 'RELEASED', 'EXPIRED')),
  lock_token text not null unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create index if not exists idx_stock_reservations_household_id on public.stock_reservations(household_id);
create index if not exists idx_stock_reservations_lot_status on public.stock_reservations(stock_lot_id, status);
create index if not exists idx_stock_reservations_plan_id on public.stock_reservations(meal_plan_id);
create index if not exists idx_stock_reservations_dog_id on public.stock_reservations(dog_id);

alter table public.stock_reservations enable row level security;

-- We use a row-level lock on stock_lots so concurrent plan saves can never reserve more than AvailableStock.
create or replace function public.reserve_stock_for_plan(
  p_household_id uuid,
  p_stock_lot_id uuid,
  p_meal_plan_id uuid,
  p_dog_id uuid,
  p_grams numeric,
  p_lock_token text,
  p_expires_at timestamptz
)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_remaining numeric;
  v_active_reserved numeric;
  v_available numeric;
begin
  if p_grams <= 0 then
    raise exception 'Reserved grams must be positive';
  end if;

  -- Idempotent replay check on unique lock token.
  if exists (select 1 from public.stock_reservations where lock_token = p_lock_token) then
    return true;
  end if;

  select remaining_grams into v_remaining
  from public.stock_lots
  where id = p_stock_lot_id
    and household_id = p_household_id
  for update;

  if v_remaining is null then
    raise exception 'Stock lot not found in household';
  end if;

  select coalesce(sum(reserved_grams), 0) into v_active_reserved
  from public.stock_reservations
  where stock_lot_id = p_stock_lot_id
    and status = 'ACTIVE';

  v_available := greatest(0, v_remaining - v_active_reserved);
  if p_grams > v_available then
    raise exception 'STOCK_RESERVATION_CONFLICT: requested % g exceeds available % g', p_grams, v_available;
  end if;

  insert into public.stock_reservations (
    household_id, stock_lot_id, meal_plan_id, dog_id, reserved_grams, status, lock_token, expires_at
  )
  values (
    p_household_id, p_stock_lot_id, p_meal_plan_id, p_dog_id, p_grams, 'ACTIVE', p_lock_token, p_expires_at
  );

  return true;
end;
$$;

create or replace function public.release_plan_reservations(
  p_household_id uuid,
  p_meal_plan_id uuid
)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_released integer;
begin
  update public.stock_reservations
  set status = 'RELEASED'
  where household_id = p_household_id
    and meal_plan_id = p_meal_plan_id
    and status = 'ACTIVE';

  get diagnostics v_released = row_count;
  return v_released;
end;
$$;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    grant select, insert, update, delete on public.stock_reservations to authenticated;
    grant execute on function public.reserve_stock_for_plan(uuid, uuid, uuid, uuid, numeric, text, timestamptz) to authenticated;
    grant execute on function public.release_plan_reservations(uuid, uuid) to authenticated;
  end if;

  if exists (select 1 from pg_roles where rolname = 'authenticated')
     and exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'auth' and p.proname = 'uid') then
    drop policy if exists "stock_reservations_household_access" on public.stock_reservations;
    create policy "stock_reservations_household_access" on public.stock_reservations for all to authenticated
      using (private.is_household_member(household_id))
      with check (private.is_household_member(household_id));
  end if;
end $$;

-- ============================================================================
-- 5. RETROSPECTIVE SHOPPING: RETAIL PACK SIZES & CORRECTION METADATA
-- ============================================================================

alter table public.shopping_items
  add column if not exists pack_size_grams integer,
  add column if not exists pack_count integer,
  add column if not exists correction_reason text;

-- ============================================================================
-- 6. EXPANDED HEALTH TRACKING: MEDICATION DOSAGES & VACCINATION BOOSTERS
-- ============================================================================

alter table public.health_events
  add column if not exists medication_dosage text,
  add column if not exists medication_frequency text,
  add column if not exists vaccine_batch text,
  add column if not exists next_due_date date;
