-- We build the complete BARFiq PostgreSQL 17 database with strict household Row-Level Security,
-- immutable feeding snapshots, automatic 3-vote community verification, and idempotent stock deductions.
-- Source: https://supabase.com/docs/guides/database/postgres/row-level-security
-- Source: https://supabase.com/docs/guides/api/securing-your-api

-- PostgreSQL 13+ (including Supabase Postgres 17) provides gen_random_uuid() natively in core.

-- We keep internal security helper tools inside a private shelf that the public Data API cannot touch directly.
create schema if not exists private;

-- ============================================================================
-- 1. USERS, LEGAL CONSENTS & HOUSEHOLDS
-- ============================================================================

create table if not exists public.users (
  id uuid primary key,
  email text not null unique,
  display_name text not null,
  is_system_admin boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_legal_consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  consent_version text not null,
  consent_text_hash text not null,
  locale text not null default 'cs',
  accepted_at timestamptz not null default now(),
  unique (user_id, consent_version)
);
create index if not exists idx_user_legal_consents_user_id on public.user_legal_consents(user_id);

create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_by_user_id uuid not null references public.users(id),
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_households_created_by on public.households(created_by_user_id);

create table if not exists public.household_members (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  role text not null check (role in ('OWNER', 'ADMIN', 'MEMBER')),
  joined_at timestamptz not null default now(),
  unique (household_id, user_id)
);
create index if not exists idx_household_members_household_id on public.household_members(household_id);
create index if not exists idx_household_members_user_id on public.household_members(user_id);

create table if not exists public.invitations (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  invited_email text not null,
  role text not null check (role in ('ADMIN', 'MEMBER')),
  invite_code text not null unique,
  status text not null default 'PENDING' check (status in ('PENDING', 'ACCEPTED', 'REVOKED')),
  created_by_user_id uuid not null references public.users(id),
  created_at timestamptz not null default now()
);
create index if not exists idx_invitations_household_id on public.invitations(household_id);

-- ============================================================================
-- 2. PRIVATE RLS AUTHORIZATION HELPERS
-- ============================================================================

-- We verify household membership and role on the private shelf so RLS policies run cleanly without infinite loops.
create or replace function private.is_household_member(
  p_household_id uuid,
  p_roles text[] default array['OWNER', 'ADMIN', 'MEMBER']
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.household_members hm
    where hm.household_id = p_household_id
      and hm.user_id = (select auth.uid())
      and hm.role = any(p_roles)
  );
$$;

create or replace function private.has_accepted_legal_consent(p_version text default '2026-10-v2.0')
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_legal_consents c
    where c.user_id = (select auth.uid())
      and c.consent_version = p_version
  );
$$;

create or replace function private.is_system_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.users u
    where u.id = (select auth.uid())
      and u.is_system_admin = true
  );
$$;

revoke all on function private.is_household_member(uuid, text[]) from public;
revoke all on function private.has_accepted_legal_consent(text) from public;
revoke all on function private.is_system_admin() from public;

-- ============================================================================
-- 3. DOG BREEDS, PROFILES, VERSIONING & HARD RESTRICTIONS
-- ============================================================================

create table if not exists public.dog_breeds (
  id text primary key,
  name_cs text not null,
  name_en text not null,
  size_category text not null check (size_category in ('TOY', 'SMALL', 'MEDIUM', 'LARGE', 'GIANT')),
  typical_adult_weight_min_kg numeric(5,2) not null,
  typical_adult_weight_max_kg numeric(5,2) not null,
  growth_maturity_months integer not null,
  senior_age_years integer not null,
  predispositions_cs text[] not null default '{}',
  predispositions_en text[] not null default '{}'
);

create table if not exists public.dogs (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  name text not null,
  breed_id text not null references public.dog_breeds(id),
  sex text not null check (sex in ('MALE', 'FEMALE')),
  birth_date date not null,
  is_neutered boolean not null default false,
  photo_storage_path text,
  current_weight_kg numeric(6,2) not null check (current_weight_kg > 0),
  target_weight_kg numeric(6,2) not null check (target_weight_kg > 0),
  life_stage text not null check (life_stage in ('PUPPY_GROWING', 'YOUNG_ADULT', 'ADULT', 'SENIOR', 'PREGNANT_LACTATING')),
  activity_level text not null check (activity_level in ('LOW', 'NORMAL', 'HIGH', 'WORKING_SPORT')),
  bcs integer not null check (bcs between 1 and 9),
  mcs text not null check (mcs in ('NORMAL', 'MILD_LOSS', 'MODERATE_LOSS', 'SEVERE_LOSS')),
  meals_per_day integer not null default 2 check (meals_per_day between 1 and 6),
  is_active boolean not null default true,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_dogs_household_id on public.dogs(household_id);
create index if not exists idx_dogs_breed_id on public.dogs(breed_id);

create table if not exists public.dog_profile_versions (
  id uuid primary key default gen_random_uuid(),
  dog_id uuid not null references public.dogs(id) on delete cascade,
  household_id uuid not null references public.households(id) on delete cascade,
  version_number integer not null,
  weight_kg numeric(6,2) not null,
  target_weight_kg numeric(6,2) not null,
  life_stage text not null,
  activity_level text not null,
  bcs integer not null,
  mcs text not null,
  is_neutered boolean not null,
  calculated_mer_kcal numeric(8,2) not null,
  calculated_daily_grams numeric(8,2) not null,
  recorded_at timestamptz not null default now(),
  unique (dog_id, version_number)
);
create index if not exists idx_dog_profile_versions_dog_id on public.dog_profile_versions(dog_id);
create index if not exists idx_dog_profile_versions_household_id on public.dog_profile_versions(household_id);

create table if not exists public.allergen_groups (
  id text primary key,
  name_cs text not null,
  name_en text not null
);

create table if not exists public.ingredients (
  id text primary key,
  name_cs text not null,
  name_en text not null,
  category text not null,
  allergen_groups text[] not null default '{}',
  usda_fdc_id text,
  is_verified_base boolean not null default true
);

create table if not exists public.ingredient_aliases (
  id uuid primary key default gen_random_uuid(),
  ingredient_id text not null references public.ingredients(id) on delete cascade,
  alias_text text not null,
  locale text not null default 'cs'
);
create index if not exists idx_ingredient_aliases_ingredient_id on public.ingredient_aliases(ingredient_id);

create table if not exists public.dog_restrictions (
  id uuid primary key default gen_random_uuid(),
  dog_id uuid not null references public.dogs(id) on delete cascade,
  household_id uuid not null references public.households(id) on delete cascade,
  restriction_type text not null check (restriction_type in ('CONFIRMED_ALLERGY', 'SUSPECTED_ALLERGY', 'INTOLERANCE', 'VET_DIET_BAN', 'PREFERENCE')),
  target_kind text not null check (target_kind in ('INGREDIENT', 'ALLERGEN_GROUP')),
  ingredient_id text references public.ingredients(id),
  allergen_group text references public.allergen_groups(id),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_dog_restrictions_dog_id on public.dog_restrictions(dog_id);
create index if not exists idx_dog_restrictions_household_id on public.dog_restrictions(household_id);

-- ============================================================================
-- 4. NUTRIENTS, FUNCTIONAL TAGS & COMMUNITY PRODUCT CATALOG
-- ============================================================================

create table if not exists public.nutrients (
  key text primary key,
  nutrient_group text not null,
  unit text not null,
  symbol text not null,
  name_cs text not null,
  name_en text not null
);

create table if not exists public.nutrient_reference_rules (
  id uuid primary key default gen_random_uuid(),
  nutrient_key text not null references public.nutrients(key) on delete cascade,
  life_stage text not null,
  per_1000_kcal_min numeric(12,4),
  per_1000_kcal_recommended numeric(12,4),
  per_1000_kcal_safe_max numeric(12,4),
  rule_version text not null default '2.0.0-fediaf-2024'
);
create index if not exists idx_nutrient_ref_rules_key on public.nutrient_reference_rules(nutrient_key);

create table if not exists public.nutrient_values (
  id uuid primary key default gen_random_uuid(),
  ingredient_id text not null references public.ingredients(id) on delete cascade,
  nutrient_key text not null references public.nutrients(key) on delete cascade,
  amount_per_100g numeric(12,4), -- NULL means unknown, NEVER zero
  unique (ingredient_id, nutrient_key)
);
create index if not exists idx_nutrient_values_ingredient_id on public.nutrient_values(ingredient_id);

create table if not exists public.functional_tags (
  key text primary key,
  name_cs text not null,
  name_en text not null,
  recommended_weekly_servings integer not null default 3
);

create table if not exists public.item_functional_tags (
  id uuid primary key default gen_random_uuid(),
  ingredient_id text not null references public.ingredients(id) on delete cascade,
  functional_tag_key text not null references public.functional_tags(key) on delete cascade,
  unique (ingredient_id, functional_tag_key)
);
create index if not exists idx_item_functional_tags_ingredient_id on public.item_functional_tags(ingredient_id);

create table if not exists public.catalog_items (
  id uuid primary key default gen_random_uuid(),
  brand text not null,
  name_cs text not null,
  name_en text not null,
  item_type text not null check (item_type in ('BARF_MIX', 'CANNED', 'TREAT', 'SUPPLEMENT')),
  verification_status text not null default 'PENDING_REVIEW' check (verification_status in ('VERIFIED', 'PENDING_REVIEW', 'FLAGGED')),
  label_photo_storage_path text,
  created_by_user_id uuid not null references public.users(id),
  verified_by_admin_user_id uuid references public.users(id),
  confirmation_count integer not null default 0,
  merged_into_catalog_item_id uuid references public.catalog_items(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_catalog_items_created_by on public.catalog_items(created_by_user_id);
create index if not exists idx_catalog_items_status on public.catalog_items(verification_status);

create table if not exists public.product_composition_versions (
  id uuid primary key default gen_random_uuid(),
  catalog_item_id uuid not null references public.catalog_items(id) on delete cascade,
  version_number integer not null,
  is_composition_complete boolean not null default false,
  lines_json jsonb not null default '[]'::jsonb,
  nutrients_per_100g_json jsonb not null default '{}'::jsonb,
  functional_tags text[] not null default '{}',
  created_by_user_id uuid not null references public.users(id),
  created_at timestamptz not null default now(),
  unique (catalog_item_id, version_number)
);
create index if not exists idx_prod_comp_catalog_item_id on public.product_composition_versions(catalog_item_id);

create table if not exists public.community_verifications (
  id uuid primary key default gen_random_uuid(),
  catalog_item_id uuid not null references public.catalog_items(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  is_admin_approval boolean not null default false,
  confirmed_at timestamptz not null default now(),
  unique (catalog_item_id, user_id)
);
create index if not exists idx_community_verifications_item_id on public.community_verifications(catalog_item_id);

create table if not exists public.composition_reports (
  id uuid primary key default gen_random_uuid(),
  catalog_item_id uuid not null references public.catalog_items(id) on delete cascade,
  reported_by_user_id uuid not null references public.users(id),
  reason text not null,
  status text not null default 'OPEN' check (status in ('OPEN', 'RESOLVED')),
  created_at timestamptz not null default now()
);
create index if not exists idx_composition_reports_item_id on public.composition_reports(catalog_item_id);

-- We prevent authors from verifying their own products and auto-promote items at 3 independent votes or 1 admin approval.
create or replace function public.handle_community_verification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_creator_id uuid;
  v_vote_count integer;
begin
  select created_by_user_id into v_creator_id
  from public.catalog_items
  where id = new.catalog_item_id;

  if v_creator_id = new.user_id and new.is_admin_approval = false then
    raise exception 'Product creator cannot self-verify their own submission';
  end if;

  select count(distinct user_id) into v_vote_count
  from public.community_verifications
  where catalog_item_id = new.catalog_item_id
    and user_id <> v_creator_id;

  update public.catalog_items
  set confirmation_count = v_vote_count,
      verification_status = case
        when new.is_admin_approval = true or v_vote_count >= 3 then 'VERIFIED'
        else verification_status
      end,
      verified_by_admin_user_id = case
        when new.is_admin_approval = true then new.user_id
        else verified_by_admin_user_id
      end,
      updated_at = now()
  where id = new.catalog_item_id;

  return new;
end;
$$;

drop trigger if exists trg_community_verification_promote on public.community_verifications;
create trigger trg_community_verification_promote
  after insert on public.community_verifications
  for each row execute function public.handle_community_verification();

-- ============================================================================
-- 5. RECIPES, MEAL PLANS, FEEDING LOGS & IMMUTABLE SNAPSHOTS
-- ============================================================================

create table if not exists public.recipes (
  id uuid primary key default gen_random_uuid(),
  household_id uuid references public.households(id) on delete cascade,
  name text not null,
  description text not null default '',
  is_public_community boolean not null default false,
  created_by_user_id uuid not null references public.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_recipes_household_id on public.recipes(household_id);

create table if not exists public.recipe_versions (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references public.recipes(id) on delete cascade,
  version_number integer not null,
  lines_json jsonb not null default '[]'::jsonb,
  raw_total_grams numeric(10,2) not null,
  yield_grams numeric(10,2) not null,
  default_portions integer not null default 1,
  notes text not null default '',
  created_at timestamptz not null default now(),
  unique (recipe_id, version_number)
);
create index if not exists idx_recipe_versions_recipe_id on public.recipe_versions(recipe_id);

create table if not exists public.meal_plans (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  dog_id uuid not null references public.dogs(id) on delete cascade,
  title text not null,
  start_date date not null,
  end_date date not null,
  mode text not null check (mode in ('MANUAL', 'AUTO_GENERATE', 'OPTIMIZE')),
  status text not null default 'ACTIVE' check (status in ('DRAFT', 'ACTIVE', 'NEEDS_REVIEW', 'ARCHIVED')),
  review_reason text,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_meal_plans_household_id on public.meal_plans(household_id);
create index if not exists idx_meal_plans_dog_id on public.meal_plans(dog_id);

create table if not exists public.planned_meals (
  id uuid primary key default gen_random_uuid(),
  meal_plan_id uuid not null references public.meal_plans(id) on delete cascade,
  dog_id uuid not null references public.dogs(id) on delete cascade,
  planned_date date not null,
  meal_slot integer not null default 1,
  items_json jsonb not null default '[]'::jsonb,
  needs_review boolean not null default false,
  review_reason text
);
create index if not exists idx_planned_meals_plan_id on public.planned_meals(meal_plan_id);
create index if not exists idx_planned_meals_dog_date on public.planned_meals(dog_id, planned_date);

create table if not exists public.feeding_events (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  dog_id uuid not null references public.dogs(id) on delete cascade,
  client_operation_id text not null unique,
  fed_at timestamptz not null,
  items_json jsonb not null default '[]'::jsonb,
  notes text not null default '',
  had_safety_override boolean not null default false,
  logged_by_user_id uuid not null references public.users(id),
  created_at timestamptz not null default now()
);
create index if not exists idx_feeding_events_household_id on public.feeding_events(household_id);
create index if not exists idx_feeding_events_dog_fed_at on public.feeding_events(dog_id, fed_at desc);

create table if not exists public.feeding_snapshots (
  id uuid primary key default gen_random_uuid(),
  feeding_event_id uuid not null unique references public.feeding_events(id) on delete cascade,
  household_id uuid not null references public.households(id) on delete cascade,
  dog_id uuid not null references public.dogs(id) on delete cascade,
  dog_profile_version_id uuid references public.dog_profile_versions(id),
  engine_version text not null,
  total_grams numeric(10,2) not null,
  eligibility_status_at_feeding text not null,
  nutrients_known_total_json jsonb not null,
  nutrients_unknown_keys text[] not null default '{}',
  nutrients_completely_unknown_keys text[] not null default '{}',
  functional_tags_present text[] not null default '{}',
  frozen_items_json jsonb not null,
  captured_at timestamptz not null default now()
);
create index if not exists idx_feeding_snapshots_dog_captured on public.feeding_snapshots(dog_id, captured_at desc);
create index if not exists idx_feeding_snapshots_household_id on public.feeding_snapshots(household_id);

-- We lock feeding snapshots in amber so editing recipes or allergies later can never rewrite past nutrition history.
create or replace function public.prevent_feeding_snapshot_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'feeding_snapshots are immutable and cannot be updated';
end;
$$;

drop trigger if exists trg_feeding_snapshots_immutable on public.feeding_snapshots;
create trigger trg_feeding_snapshots_immutable
  before update on public.feeding_snapshots
  for each row execute function public.prevent_feeding_snapshot_mutation();

-- ============================================================================
-- 6. STORAGE LOCATIONS, STOCK LOTS, IDEMPOTENT STOCK TRANSACTIONS & SHOPPING
-- ============================================================================

create table if not exists public.storage_locations (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  name text not null,
  location_type text not null check (location_type in ('FREEZER', 'FRIDGE', 'PANTRY'))
);
create index if not exists idx_storage_locations_household_id on public.storage_locations(household_id);

create table if not exists public.stock_lots (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  storage_location_id uuid not null references public.storage_locations(id) on delete cascade,
  location_type text not null check (location_type in ('FREEZER', 'FRIDGE', 'PANTRY')),
  ref_kind text not null check (ref_kind in ('INGREDIENT', 'CATALOG_ITEM', 'RECIPE_VERSION')),
  ref_id text not null,
  label text not null,
  batch_code text not null,
  initial_grams numeric(10,2) not null,
  remaining_grams numeric(10,2) not null check (remaining_grams >= 0),
  initial_portions integer not null default 1,
  remaining_portions integer not null default 1 check (remaining_portions >= 0),
  prepared_at timestamptz not null default now(),
  expires_at timestamptz not null,
  version integer not null default 1,
  updated_at timestamptz not null default now()
);
create index if not exists idx_stock_lots_household_expiry on public.stock_lots(household_id, expires_at asc);

create table if not exists public.stock_transactions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  stock_lot_id uuid not null references public.stock_lots(id) on delete cascade,
  idempotency_key text not null unique,
  transaction_type text not null check (transaction_type in ('BATCH_ADD', 'MANUAL_ADD', 'FEEDING_DEDUCT', 'BATCH_RAW_DEDUCT', 'ADJUSTMENT', 'EXPIRED_DISCARD')),
  delta_grams numeric(10,2) not null,
  delta_portions integer not null default 0,
  feeding_event_id uuid references public.feeding_events(id) on delete set null,
  created_by_user_id uuid not null references public.users(id),
  created_at timestamptz not null default now()
);
create index if not exists idx_stock_transactions_household_id on public.stock_transactions(household_id);
create index if not exists idx_stock_transactions_stock_lot_id on public.stock_transactions(stock_lot_id);

-- We process stock deductions through an idempotent gate so offline retry bursts can never subtract a freezer pack twice.
create or replace function public.apply_feeding_with_stock_deduction(
  p_household_id uuid,
  p_stock_lot_id uuid,
  p_idempotency_key text,
  p_deduct_grams numeric,
  p_deduct_portions integer,
  p_feeding_event_id uuid,
  p_user_id uuid
)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_inserted_id uuid;
begin
  insert into public.stock_transactions (
    household_id,
    stock_lot_id,
    idempotency_key,
    transaction_type,
    delta_grams,
    delta_portions,
    feeding_event_id,
    created_by_user_id
  )
  values (
    p_household_id,
    p_stock_lot_id,
    p_idempotency_key,
    'FEEDING_DEDUCT',
    -abs(p_deduct_grams),
    -abs(p_deduct_portions),
    p_feeding_event_id,
    p_user_id
  )
  on conflict (idempotency_key) do nothing
  returning id into v_inserted_id;

  -- If the key was already seen before, do not deduct stock a second time.
  if v_inserted_id is null then
    return false;
  end if;

  update public.stock_lots
  set remaining_grams = greatest(0, remaining_grams - abs(p_deduct_grams)),
      remaining_portions = greatest(0, remaining_portions - abs(p_deduct_portions)),
      version = version + 1,
      updated_at = now()
  where id = p_stock_lot_id
    and household_id = p_household_id;

  return true;
end;
$$;

create table if not exists public.shopping_lists (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  meal_plan_id uuid references public.meal_plans(id) on delete set null,
  title text not null,
  currency text not null default 'CZK',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_shopping_lists_household_id on public.shopping_lists(household_id);

create table if not exists public.shopping_items (
  id uuid primary key default gen_random_uuid(),
  shopping_list_id uuid not null references public.shopping_lists(id) on delete cascade,
  household_id uuid not null references public.households(id) on delete cascade,
  ref_kind text not null,
  ref_id text not null,
  label text not null,
  required_grams numeric(10,2) not null,
  in_stock_grams numeric(10,2) not null default 0,
  to_buy_grams numeric(10,2) not null,
  manual_price numeric(10,2), -- Purely optional manual price entered while shopping
  is_purchased boolean not null default false
);
create index if not exists idx_shopping_items_list_id on public.shopping_items(shopping_list_id);
create index if not exists idx_shopping_items_household_id on public.shopping_items(household_id);

-- ============================================================================
-- 7. HEALTH JOURNAL & WEIGHT RECORDS
-- ============================================================================

create table if not exists public.weight_records (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  dog_id uuid not null references public.dogs(id) on delete cascade,
  recorded_at timestamptz not null default now(),
  weight_kg numeric(6,2) not null check (weight_kg > 0),
  bcs integer not null check (bcs between 1 and 9),
  mcs text not null,
  notes text not null default ''
);
create index if not exists idx_weight_records_dog_date on public.weight_records(dog_id, recorded_at desc);
create index if not exists idx_weight_records_household_id on public.weight_records(household_id);

create table if not exists public.health_events (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  dog_id uuid not null references public.dogs(id) on delete cascade,
  event_type text not null check (event_type in ('STOOL', 'SYMPTOM', 'MEDICATION', 'VACCINATION', 'VET_VISIT')),
  occurred_at timestamptz not null default now(),
  title text not null,
  stool_score integer check (stool_score is null or stool_score between 1 and 7),
  severity integer check (severity is null or severity between 1 and 5),
  notes text not null default '',
  attachment_storage_path text
);
create index if not exists idx_health_events_dog_date on public.health_events(dog_id, occurred_at desc);
create index if not exists idx_health_events_household_id on public.health_events(household_id);

-- ============================================================================
-- 8. ROW-LEVEL SECURITY (ENABLE ON EVERY PUBLIC TABLE) & POLICIES
-- ============================================================================

do $$
declare
  tbl text;
  all_tables text[] := array[
    'users', 'user_legal_consents', 'households', 'household_members', 'invitations',
    'dog_breeds', 'dogs', 'dog_profile_versions', 'dog_restrictions',
    'allergen_groups', 'ingredients', 'ingredient_aliases',
    'nutrients', 'nutrient_reference_rules', 'nutrient_values',
    'functional_tags', 'item_functional_tags',
    'catalog_items', 'product_composition_versions', 'community_verifications', 'composition_reports',
    'recipes', 'recipe_versions', 'meal_plans', 'planned_meals',
    'feeding_events', 'feeding_snapshots',
    'storage_locations', 'stock_lots', 'stock_transactions',
    'shopping_lists', 'shopping_items', 'weight_records', 'health_events'
  ];
begin
  foreach tbl in array all_tables loop
    execute format('alter table public.%I enable row level security;', tbl);
  end loop;
end $$;

-- Grant explicit minimal Data API privileges when Supabase roles exist.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    grant usage on schema private to authenticated;
    grant execute on function private.is_household_member(uuid, text[]) to authenticated;
    grant execute on function private.has_accepted_legal_consent(text) to authenticated;
    grant execute on function private.is_system_admin() to authenticated;
    grant execute on function public.apply_feeding_with_stock_deduction(uuid, uuid, text, numeric, integer, uuid, uuid) to authenticated;

    grant select, insert, update, delete on all tables in schema public to authenticated;
  end if;

  if exists (select 1 from pg_roles where rolname = 'anon') then
    grant select on public.dog_breeds, public.allergen_groups, public.ingredients,
      public.ingredient_aliases, public.nutrients, public.nutrient_reference_rules,
      public.nutrient_values, public.functional_tags, public.item_functional_tags to anon;
  end if;
end $$;

-- Create RLS policies cleanly when Supabase auth.uid() and authenticated role are present.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated')
     and exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'auth' and p.proname = 'uid') then

    -- Reference tables: readable by signed-in and anonymous users
    drop policy if exists "ref_breeds_read" on public.dog_breeds;
    create policy "ref_breeds_read" on public.dog_breeds for select to anon, authenticated using (true);

    drop policy if exists "ref_allergens_read" on public.allergen_groups;
    create policy "ref_allergens_read" on public.allergen_groups for select to anon, authenticated using (true);

    drop policy if exists "ref_ingredients_read" on public.ingredients;
    create policy "ref_ingredients_read" on public.ingredients for select to anon, authenticated using (true);

    drop policy if exists "ref_aliases_read" on public.ingredient_aliases;
    create policy "ref_aliases_read" on public.ingredient_aliases for select to anon, authenticated using (true);

    drop policy if exists "ref_nutrients_read" on public.nutrients;
    create policy "ref_nutrients_read" on public.nutrients for select to anon, authenticated using (true);

    drop policy if exists "ref_nutrient_rules_read" on public.nutrient_reference_rules;
    create policy "ref_nutrient_rules_read" on public.nutrient_reference_rules for select to anon, authenticated using (true);

    drop policy if exists "ref_nutrient_values_read" on public.nutrient_values;
    create policy "ref_nutrient_values_read" on public.nutrient_values for select to anon, authenticated using (true);

    drop policy if exists "ref_func_tags_read" on public.functional_tags;
    create policy "ref_func_tags_read" on public.functional_tags for select to anon, authenticated using (true);

    drop policy if exists "ref_item_func_tags_read" on public.item_functional_tags;
    create policy "ref_item_func_tags_read" on public.item_functional_tags for select to anon, authenticated using (true);

    -- Users & legal consents (owner only)
    drop policy if exists "users_select_own" on public.users;
    create policy "users_select_own" on public.users for select to authenticated using ((select auth.uid()) = id);

    drop policy if exists "users_update_own" on public.users;
    create policy "users_update_own" on public.users for update to authenticated
      using ((select auth.uid()) = id)
      with check ((select auth.uid()) = id and is_system_admin = false);

    drop policy if exists "consents_select_own" on public.user_legal_consents;
    create policy "consents_select_own" on public.user_legal_consents for select to authenticated
      using ((select auth.uid()) = user_id);

    drop policy if exists "consents_insert_own" on public.user_legal_consents;
    create policy "consents_insert_own" on public.user_legal_consents for insert to authenticated
      with check ((select auth.uid()) = user_id);

    -- Households & members
    drop policy if exists "households_select_member" on public.households;
    create policy "households_select_member" on public.households for select to authenticated
      using (private.is_household_member(id));

    drop policy if exists "households_insert_consented" on public.households;
    create policy "households_insert_consented" on public.households for insert to authenticated
      with check ((select auth.uid()) = created_by_user_id and private.has_accepted_legal_consent());

    drop policy if exists "households_update_admin" on public.households;
    create policy "households_update_admin" on public.households for update to authenticated
      using (private.is_household_member(id, array['OWNER', 'ADMIN']))
      with check (private.is_household_member(id, array['OWNER', 'ADMIN']));

    drop policy if exists "members_select_household" on public.household_members;
    create policy "members_select_household" on public.household_members for select to authenticated
      using (private.is_household_member(household_id));

    drop policy if exists "members_manage_owner_admin" on public.household_members;
    create policy "members_manage_owner_admin" on public.household_members for all to authenticated
      using (private.is_household_member(household_id, array['OWNER', 'ADMIN']))
      with check (private.is_household_member(household_id, array['OWNER', 'ADMIN']));

    drop policy if exists "invitations_manage_admin" on public.invitations;
    create policy "invitations_manage_admin" on public.invitations for all to authenticated
      using (private.is_household_member(household_id, array['OWNER', 'ADMIN']))
      with check (private.is_household_member(household_id, array['OWNER', 'ADMIN']));

    -- Household-scoped operational tables (dogs, plans, feedings, stock, shopping, health)
    drop policy if exists "dogs_household_access" on public.dogs;
    create policy "dogs_household_access" on public.dogs for all to authenticated
      using (private.is_household_member(household_id))
      with check (private.is_household_member(household_id) and private.has_accepted_legal_consent());

    drop policy if exists "dog_versions_household_access" on public.dog_profile_versions;
    create policy "dog_versions_household_access" on public.dog_profile_versions for all to authenticated
      using (private.is_household_member(household_id))
      with check (private.is_household_member(household_id) and private.has_accepted_legal_consent());

    drop policy if exists "dog_restrictions_household_access" on public.dog_restrictions;
    create policy "dog_restrictions_household_access" on public.dog_restrictions for all to authenticated
      using (private.is_household_member(household_id))
      with check (private.is_household_member(household_id) and private.has_accepted_legal_consent());

    drop policy if exists "meal_plans_household_access" on public.meal_plans;
    create policy "meal_plans_household_access" on public.meal_plans for all to authenticated
      using (private.is_household_member(household_id))
      with check (private.is_household_member(household_id) and private.has_accepted_legal_consent());

    drop policy if exists "planned_meals_household_access" on public.planned_meals;
    create policy "planned_meals_household_access" on public.planned_meals for all to authenticated
      using (exists (select 1 from public.meal_plans mp where mp.id = meal_plan_id and private.is_household_member(mp.household_id)))
      with check (exists (select 1 from public.meal_plans mp where mp.id = meal_plan_id and private.is_household_member(mp.household_id)));

    drop policy if exists "feeding_events_household_access" on public.feeding_events;
    create policy "feeding_events_household_access" on public.feeding_events for all to authenticated
      using (private.is_household_member(household_id))
      with check (private.is_household_member(household_id) and private.has_accepted_legal_consent());

    drop policy if exists "feeding_snapshots_select_insert" on public.feeding_snapshots;
    create policy "feeding_snapshots_select_insert" on public.feeding_snapshots for select to authenticated
      using (private.is_household_member(household_id));

    drop policy if exists "feeding_snapshots_insert_only" on public.feeding_snapshots;
    create policy "feeding_snapshots_insert_only" on public.feeding_snapshots for insert to authenticated
      with check (private.is_household_member(household_id) and private.has_accepted_legal_consent());

    drop policy if exists "storage_locations_household_access" on public.storage_locations;
    create policy "storage_locations_household_access" on public.storage_locations for all to authenticated
      using (private.is_household_member(household_id))
      with check (private.is_household_member(household_id));

    drop policy if exists "stock_lots_household_access" on public.stock_lots;
    create policy "stock_lots_household_access" on public.stock_lots for all to authenticated
      using (private.is_household_member(household_id))
      with check (private.is_household_member(household_id));

    drop policy if exists "stock_tx_household_access" on public.stock_transactions;
    create policy "stock_tx_household_access" on public.stock_transactions for all to authenticated
      using (private.is_household_member(household_id))
      with check (private.is_household_member(household_id));

    drop policy if exists "shopping_lists_household_access" on public.shopping_lists;
    create policy "shopping_lists_household_access" on public.shopping_lists for all to authenticated
      using (private.is_household_member(household_id))
      with check (private.is_household_member(household_id));

    drop policy if exists "shopping_items_household_access" on public.shopping_items;
    create policy "shopping_items_household_access" on public.shopping_items for all to authenticated
      using (private.is_household_member(household_id))
      with check (private.is_household_member(household_id));

    drop policy if exists "weight_records_household_access" on public.weight_records;
    create policy "weight_records_household_access" on public.weight_records for all to authenticated
      using (private.is_household_member(household_id))
      with check (private.is_household_member(household_id));

    drop policy if exists "health_events_household_access" on public.health_events;
    create policy "health_events_household_access" on public.health_events for all to authenticated
      using (private.is_household_member(household_id))
      with check (private.is_household_member(household_id));

    -- Community catalog & recipes
    drop policy if exists "catalog_items_read_all" on public.catalog_items;
    create policy "catalog_items_read_all" on public.catalog_items for select to authenticated using (true);

    drop policy if exists "catalog_items_insert_auth" on public.catalog_items;
    create policy "catalog_items_insert_auth" on public.catalog_items for insert to authenticated
      with check ((select auth.uid()) = created_by_user_id and verification_status = 'PENDING_REVIEW');

    drop policy if exists "catalog_items_update_owner_or_admin" on public.catalog_items;
    create policy "catalog_items_update_owner_or_admin" on public.catalog_items for update to authenticated
      using ((select auth.uid()) = created_by_user_id or private.is_system_admin())
      with check ((select auth.uid()) = created_by_user_id or private.is_system_admin());

    drop policy if exists "prod_comp_read_all" on public.product_composition_versions;
    create policy "prod_comp_read_all" on public.product_composition_versions for select to authenticated using (true);

    drop policy if exists "prod_comp_insert_auth" on public.product_composition_versions;
    create policy "prod_comp_insert_auth" on public.product_composition_versions for insert to authenticated
      with check ((select auth.uid()) = created_by_user_id);

    drop policy if exists "comm_verif_read_all" on public.community_verifications;
    create policy "comm_verif_read_all" on public.community_verifications for select to authenticated using (true);

    drop policy if exists "comm_verif_insert_own" on public.community_verifications;
    create policy "comm_verif_insert_own" on public.community_verifications for insert to authenticated
      with check ((select auth.uid()) = user_id and (is_admin_approval = false or private.is_system_admin()));

    drop policy if exists "comp_reports_read_all" on public.composition_reports;
    create policy "comp_reports_read_all" on public.composition_reports for select to authenticated using (true);

    drop policy if exists "comp_reports_insert_own" on public.composition_reports;
    create policy "comp_reports_insert_own" on public.composition_reports for insert to authenticated
      with check ((select auth.uid()) = reported_by_user_id);

    drop policy if exists "recipes_read_household_or_public" on public.recipes;
    create policy "recipes_read_household_or_public" on public.recipes for select to authenticated
      using (is_public_community = true or (household_id is not null and private.is_household_member(household_id)));

    drop policy if exists "recipes_write_household" on public.recipes;
    create policy "recipes_write_household" on public.recipes for insert to authenticated
      with check ((select auth.uid()) = created_by_user_id and (household_id is null or private.is_household_member(household_id)));

    drop policy if exists "recipe_versions_read" on public.recipe_versions;
    create policy "recipe_versions_read" on public.recipe_versions for select to authenticated
      using (exists (
        select 1 from public.recipes r
        where r.id = recipe_id
          and (r.is_public_community = true or (r.household_id is not null and private.is_household_member(r.household_id)))
      ));

    drop policy if exists "recipe_versions_insert" on public.recipe_versions;
    create policy "recipe_versions_insert" on public.recipe_versions for insert to authenticated
      with check (exists (
        select 1 from public.recipes r
        where r.id = recipe_id
          and (r.created_by_user_id = (select auth.uid()) or (r.household_id is not null and private.is_household_member(r.household_id)))
      ));
  end if;
end $$;

-- ============================================================================
-- 9. SUPABASE STORAGE BUCKET & UPSERT-SAFE POLICIES (SELECT + INSERT + UPDATE)
-- ============================================================================

do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'storage' and table_name = 'buckets'
  ) then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values (
      'barfiq-media',
      'barfiq-media',
      false,
      2097152, -- 2 MB cap enforced after mandatory <=1200px client-side compression
      array['image/webp', 'image/jpeg', 'image/png']
    )
    on conflict (id) do nothing;

    -- Storage upsert requires SELECT, INSERT, and UPDATE policies per Supabase checklist.
    drop policy if exists "barfiq_media_select_own" on storage.objects;
    create policy "barfiq_media_select_own" on storage.objects for select to authenticated
      using (bucket_id = 'barfiq-media' and (storage.foldername(name))[1] = (select auth.uid())::text);

    drop policy if exists "barfiq_media_insert_own" on storage.objects;
    create policy "barfiq_media_insert_own" on storage.objects for insert to authenticated
      with check (bucket_id = 'barfiq-media' and (storage.foldername(name))[1] = (select auth.uid())::text);

    drop policy if exists "barfiq_media_update_own" on storage.objects;
    create policy "barfiq_media_update_own" on storage.objects for update to authenticated
      using (bucket_id = 'barfiq-media' and (storage.foldername(name))[1] = (select auth.uid())::text)
      with check (bucket_id = 'barfiq-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
  end if;
end $$;
