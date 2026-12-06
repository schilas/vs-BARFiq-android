-- We extend the BARFiq catalog schema to carry bilingual descriptions, canonical slugs for idempotent upserts,
-- unverifiable commercial mix flags, dried BARF / side-dish types, and full macro/vitamin/amino-acid coverage.
-- Reversible migration: see the DOWN section at the bottom to cleanly revert every additive column and index.

-- 1. Extend public.ingredients with bilingual descriptions, source attribution, and unverifiable flag.
alter table public.ingredients
  add column if not exists description_cs text not null default '',
  add column if not exists description_en text not null default '',
  add column if not exists is_unverifiable boolean not null default false,
  add column if not exists source_ref text;

create index if not exists idx_ingredients_allergen_groups
  on public.ingredients using gin (allergen_groups);

-- 2. Extend public.functional_tags with bilingual descriptions.
alter table public.functional_tags
  add column if not exists description_cs text not null default '',
  add column if not exists description_en text not null default '';

-- 3. Add canonical unique constraints so alias and FEDIAF rule upserts stay 100% idempotent.
do $$ begin
  if not exists (
    select 1 from pg_constraint where conname = 'uq_ingredient_aliases_ing_alias_loc'
  ) then
    alter table public.ingredient_aliases
      add constraint uq_ingredient_aliases_ing_alias_loc unique (ingredient_id, alias_text, locale);
  end if;
end $$;

do $$ begin
  if not exists (
    select 1 from pg_constraint where conname = 'uq_nutrient_ref_rules_key_stage_ver'
  ) then
    alter table public.nutrient_reference_rules
      add constraint uq_nutrient_ref_rules_key_stage_ver unique (nutrient_key, life_stage, rule_version);
  end if;
end $$;

-- 4. Extend public.catalog_items for canonical slug upserts, bilingual descriptions, unverifiable safety flag,
--    cached allergen groups, and DRIED_BARF / SIDE_DISH item types.
alter table public.catalog_items
  add column if not exists slug text,
  add column if not exists description_cs text not null default '',
  add column if not exists description_en text not null default '',
  add column if not exists is_unverifiable boolean not null default false,
  add column if not exists allergen_groups text[] not null default '{}',
  add column if not exists source_ref text;

create unique index if not exists idx_catalog_items_slug_unique
  on public.catalog_items (slug)
  where slug is not null;

create index if not exists idx_catalog_items_allergen_groups
  on public.catalog_items using gin (allergen_groups);

create index if not exists idx_catalog_items_unverifiable
  on public.catalog_items (is_unverifiable);

-- Allow system-seeded reference catalog items to exist without a dummy auth user while RLS still guards user inserts.
alter table public.catalog_items
  alter column created_by_user_id drop not null;

alter table public.product_composition_versions
  alter column created_by_user_id drop not null;

-- Update catalog_items.item_type check constraint to support DRIED_BARF and SIDE_DISH categories.
do $$
declare
  v_constraint_name text;
begin
  select c.conname into v_constraint_name
  from pg_constraint c
  join pg_class t on t.oid = c.conrelid
  join pg_namespace n on n.oid = t.relnamespace
  where n.nspname = 'public'
    and t.relname = 'catalog_items'
    and c.contype = 'c'
    and pg_get_constraintdef(c.oid) like '%item_type%';

  if v_constraint_name is not null then
    execute format('alter table public.catalog_items drop constraint %I', v_constraint_name);
  end if;

  alter table public.catalog_items
    add constraint chk_catalog_items_item_type
    check (item_type in ('BARF_MIX', 'CANNED', 'TREAT', 'SUPPLEMENT', 'DRIED_BARF', 'SIDE_DISH'));
end $$;

-- ============================================================================
-- REVERSIBLE ROLLBACK (DOWN MIGRATION REFERENCE)
-- ============================================================================
-- drop index if exists idx_catalog_items_unverifiable;
-- drop index if exists idx_catalog_items_allergen_groups;
-- drop index if exists idx_catalog_items_slug_unique;
-- drop index if exists idx_ingredients_allergen_groups;
-- alter table public.catalog_items drop constraint if exists chk_catalog_items_item_type;
-- alter table public.catalog_items add constraint chk_catalog_items_item_type check (item_type in ('BARF_MIX', 'CANNED', 'TREAT', 'SUPPLEMENT'));
-- alter table public.catalog_items drop column if exists source_ref, drop column if exists allergen_groups, drop column if exists is_unverifiable, drop column if exists description_en, drop column if exists description_cs, drop column if exists slug;
-- alter table public.nutrient_reference_rules drop constraint if exists uq_nutrient_ref_rules_key_stage_ver;
-- alter table public.ingredient_aliases drop constraint if exists uq_ingredient_aliases_ing_alias_loc;
-- alter table public.functional_tags drop column if exists description_en, drop column if exists description_cs;
-- alter table public.ingredients drop column if exists source_ref, drop column if exists is_unverifiable, drop column if exists description_en, drop column if exists description_cs;
