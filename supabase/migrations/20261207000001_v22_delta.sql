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
