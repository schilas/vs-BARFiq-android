// We build the full, 100% idempotent PostgreSQL seed script directly from our TypeScript catalog sources
// so Supabase PostgreSQL and offline Dexie IndexedDB always share identical reference rows without drift.
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { DOG_BREEDS } from '../src/data/breeds';
import {
  SEED_CATALOG_ITEMS,
  SEED_COMPOSITION_VERSIONS,
  SEED_INGREDIENTS,
  SEED_INGREDIENTS_BY_ID,
} from '../src/data/catalogSeed';
import {
  ALLERGEN_GROUP_LABELS,
  FUNCTIONAL_TAG_DEFINITIONS,
  NUTRIENT_DEFINITIONS,
} from '../src/data/nutrients';
import type { AllergenGroupKey } from '../src/types/domain';

function sqlStr(value: string | null | undefined): string {
  if (value === null || value === undefined) {
    return 'null';
  }
  return `'${value.replace(/'/g, "''")}'`;
}

function sqlNum(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return 'null';
  }
  return String(value);
}

function sqlTextArray(items: string[]): string {
  if (items.length === 0) {
    return "'{}'::text[]";
  }
  return `array[${items.map((x) => sqlStr(x)).join(', ')}]::text[]`;
}

const lines: string[] = [];
lines.push('-- Generated idempotent BARFiq reference catalog seed (USDA staples + Papa Don / RAK-Brno / Paex import).');
lines.push('-- Safe to run repeatedly: every table upserts by canonical primary key or slug with zero duplicates.');
lines.push('');

// 1. Allergen groups
lines.push('-- 1. Allergen groups');
const allergenKeys = Object.keys(ALLERGEN_GROUP_LABELS) as AllergenGroupKey[];
lines.push('insert into public.allergen_groups (id, name_cs, name_en) values');
lines.push(
  allergenKeys
    .map((key) => `  (${sqlStr(key)}, ${sqlStr(ALLERGEN_GROUP_LABELS[key].cs)}, ${sqlStr(ALLERGEN_GROUP_LABELS[key].en)})`)
    .join(',\n'),
);
lines.push('on conflict (id) do update set name_cs = excluded.name_cs, name_en = excluded.name_en;');
lines.push('');

// 2. Dog breeds
lines.push('-- 2. Dog breeds');
lines.push(
  'insert into public.dog_breeds (id, name_cs, name_en, size_category, typical_adult_weight_min_kg, typical_adult_weight_max_kg, growth_maturity_months, senior_age_years, predispositions_cs, predispositions_en) values',
);
lines.push(
  DOG_BREEDS.map(
    (b) =>
      `  (${sqlStr(b.id)}, ${sqlStr(b.nameCs)}, ${sqlStr(b.nameEn)}, ${sqlStr(b.sizeCategory)}, ${sqlNum(b.typicalAdultWeightMinKg)}, ${sqlNum(b.typicalAdultWeightMaxKg)}, ${sqlNum(b.growthMaturityMonths)}, ${sqlNum(b.seniorAgeYears)}, ${sqlTextArray(b.predispositionsCs)}, ${sqlTextArray(b.predispositionsEn)})`,
  ).join(',\n'),
);
lines.push(
  'on conflict (id) do update set name_cs = excluded.name_cs, name_en = excluded.name_en, size_category = excluded.size_category, typical_adult_weight_min_kg = excluded.typical_adult_weight_min_kg, typical_adult_weight_max_kg = excluded.typical_adult_weight_max_kg, growth_maturity_months = excluded.growth_maturity_months, senior_age_years = excluded.senior_age_years, predispositions_cs = excluded.predispositions_cs, predispositions_en = excluded.predispositions_en;',
);
lines.push('');

// 3. Functional tags (Layer 2 bioactives)
lines.push('-- 3. Functional tags (Layer 2 bioactives)');
lines.push('insert into public.functional_tags (key, name_cs, name_en, description_cs, description_en, recommended_weekly_servings) values');
lines.push(
  FUNCTIONAL_TAG_DEFINITIONS.map(
    (f) =>
      `  (${sqlStr(f.key)}, ${sqlStr(f.nameCs)}, ${sqlStr(f.nameEn)}, ${sqlStr(f.descriptionCs)}, ${sqlStr(f.descriptionEn)}, ${sqlNum(f.recommendedWeeklyServings)})`,
  ).join(',\n'),
);
lines.push(
  'on conflict (key) do update set name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, recommended_weekly_servings = excluded.recommended_weekly_servings;',
);
lines.push('');

// 4. Nutrients (Layer 1 macros, minerals, vitamins, fatty acids, amino acids)
lines.push('-- 4. Nutrients (Layer 1 full nutrient dictionary)');
lines.push('insert into public.nutrients (key, nutrient_group, unit, symbol, name_cs, name_en) values');
lines.push(
  NUTRIENT_DEFINITIONS.map(
    (n) =>
      `  (${sqlStr(n.key)}, ${sqlStr(n.group)}, ${sqlStr(n.unit)}, ${sqlStr(n.symbol)}, ${sqlStr(n.nameCs)}, ${sqlStr(n.nameEn)})`,
  ).join(',\n'),
);
lines.push(
  'on conflict (key) do update set nutrient_group = excluded.nutrient_group, unit = excluded.unit, symbol = excluded.symbol, name_cs = excluded.name_cs, name_en = excluded.name_en;',
);
lines.push('');

// 5. FEDIAF 2024 Nutrient reference rules
lines.push('-- 5. FEDIAF 2024 nutrient reference rules');
lines.push(
  'insert into public.nutrient_reference_rules (nutrient_key, life_stage, per_1000_kcal_min, per_1000_kcal_recommended, per_1000_kcal_safe_max, rule_version) values',
);
const ruleRows: string[] = [];
for (const n of NUTRIENT_DEFINITIONS) {
  ruleRows.push(
    `  (${sqlStr(n.key)}, 'ADULT', ${sqlNum(n.fediafAdultPer1000KcalMin)}, ${sqlNum(n.fediafAdultPer1000KcalRecommended)}, ${sqlNum(n.fediafAdultPer1000KcalSafeMax)}, '2.0.0-fediaf-2024')`,
  );
  ruleRows.push(
    `  (${sqlStr(n.key)}, 'PUPPY_GROWING', ${sqlNum(n.fediafPuppyPer1000KcalMin)}, ${sqlNum(n.fediafPuppyPer1000KcalRecommended)}, ${sqlNum(n.fediafPuppyPer1000KcalSafeMax)}, '2.0.0-fediaf-2024')`,
  );
}
lines.push(ruleRows.join(',\n'));
lines.push(
  'on conflict (nutrient_key, life_stage, rule_version) do update set per_1000_kcal_min = excluded.per_1000_kcal_min, per_1000_kcal_recommended = excluded.per_1000_kcal_recommended, per_1000_kcal_safe_max = excluded.per_1000_kcal_safe_max;',
);
lines.push('');

// 6. Verified raw ingredients
lines.push('-- 6. Raw BARF staple ingredients');
lines.push(
  'insert into public.ingredients (id, name_cs, name_en, description_cs, description_en, category, allergen_groups, usda_fdc_id, source_ref, is_verified_base, is_unverifiable) values',
);
lines.push(
  SEED_INGREDIENTS.map(
    (ing) =>
      `  (${sqlStr(ing.id)}, ${sqlStr(ing.nameCs)}, ${sqlStr(ing.nameEn)}, ${sqlStr(ing.descriptionCs ?? '')}, ${sqlStr(ing.descriptionEn ?? '')}, ${sqlStr(ing.category)}, ${sqlTextArray(ing.allergenGroups)}, ${sqlStr(ing.usdaFdcId)}, ${sqlStr(ing.sourceRef ?? (ing.usdaFdcId ? 'USDA FoodData Central' : null))}, ${ing.isVerifiedBase ? 'true' : 'false'}, false)`,
  ).join(',\n'),
);
lines.push(
  'on conflict (id) do update set name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, category = excluded.category, allergen_groups = excluded.allergen_groups, usda_fdc_id = excluded.usda_fdc_id, source_ref = excluded.source_ref, is_verified_base = excluded.is_verified_base;',
);
lines.push('');

// 7. Ingredient aliases (deduplicated per ingredient)
lines.push('-- 7. Ingredient aliases');
const aliasRows: string[] = [];
for (const ing of SEED_INGREDIENTS) {
  const seen = new Set<string>();
  for (const rawAlias of ing.aliases) {
    const clean = rawAlias.trim();
    if (!clean || seen.has(clean.toLowerCase())) {
      continue;
    }
    seen.add(clean.toLowerCase());
    aliasRows.push(`  (${sqlStr(ing.id)}, ${sqlStr(clean)}, 'cs')`);
  }
}
if (aliasRows.length > 0) {
  lines.push('insert into public.ingredient_aliases (ingredient_id, alias_text, locale) values');
  lines.push(aliasRows.join(',\n'));
  lines.push('on conflict (ingredient_id, alias_text, locale) do nothing;');
  lines.push('');
}

// 8. Ingredient functional tags
lines.push('-- 8. Ingredient functional tags');
const funcRows: string[] = [];
for (const ing of SEED_INGREDIENTS) {
  for (const tag of new Set(ing.functionalTags)) {
    funcRows.push(`  (${sqlStr(ing.id)}, ${sqlStr(tag)})`);
  }
}
if (funcRows.length > 0) {
  lines.push('insert into public.item_functional_tags (ingredient_id, functional_tag_key) values');
  lines.push(funcRows.join(',\n'));
  lines.push('on conflict (ingredient_id, functional_tag_key) do nothing;');
  lines.push('');
}

// 9. Verified nutrient values per 100g (NULL preserved strictly for unknown readings)
lines.push('-- 9. Nutrient values per 100g (null = unknown, never fabricated)');
const nutrientValueRows: string[] = [];
for (const ing of SEED_INGREDIENTS) {
  for (const def of NUTRIENT_DEFINITIONS) {
    const val = ing.nutrientsPer100g[def.key];
    if (val !== null && val !== undefined) {
      nutrientValueRows.push(`  (${sqlStr(ing.id)}, ${sqlStr(def.key)}, ${sqlNum(val)})`);
    }
  }
}
if (nutrientValueRows.length > 0) {
  lines.push('insert into public.nutrient_values (ingredient_id, nutrient_key, amount_per_100g) values');
  lines.push(nutrientValueRows.join(',\n'));
  lines.push('on conflict (ingredient_id, nutrient_key) do update set amount_per_100g = excluded.amount_per_100g;');
  lines.push('');
}

// 10. Commercial BARF mixes, canned items, dried BARF & side mixes (idempotent upsert by canonical slug)
lines.push('-- 10. Commercial BARF catalog items & composition versions (idempotent upsert by canonical slug)');
lines.push('begin;');
lines.push("select set_config('barfiq.internal_verification', 'on', true);");
const compByCatalogId = new Map(SEED_COMPOSITION_VERSIONS.map((v) => [v.catalogItemId, v]));
for (const item of SEED_CATALOG_ITEMS) {
  const comp = compByCatalogId.get(item.id);
  const derivedAllergens = new Set<string>();
  if (comp) {
    for (const line of comp.lines) {
      if (line.ingredientId && SEED_INGREDIENTS_BY_ID[line.ingredientId]) {
        for (const ag of SEED_INGREDIENTS_BY_ID[line.ingredientId].allergenGroups) {
          derivedAllergens.add(ag);
        }
      }
    }
  }
  const isUnverifiable = Boolean(item.isUnverifiable || !comp || !comp.isCompositionComplete);
  const nonNullNutrients = Object.fromEntries(
    Object.entries(comp?.nutrientsPer100g ?? {}).filter(([, v]) => v !== null && v !== undefined),
  );
  const compLinesJson = JSON.stringify(comp?.lines ?? []);
  const compNutrientsJson = JSON.stringify(nonNullNutrients);
  const compTags = comp?.functionalTags ?? [];

  lines.push(`with upserted as (`);
  lines.push(
    `  insert into public.catalog_items (slug, brand, name_cs, name_en, description_cs, description_en, item_type, verification_status, is_unverifiable, allergen_groups, source_ref, confirmation_count, created_by_user_id)`,
  );
  lines.push(
    `  values (${sqlStr(item.id)}, ${sqlStr(item.brand)}, ${sqlStr(item.nameCs)}, ${sqlStr(item.nameEn)}, ${sqlStr(item.descriptionCs ?? '')}, ${sqlStr(item.descriptionEn ?? '')}, ${sqlStr(item.itemType)}, ${sqlStr(item.verificationStatus)}, ${isUnverifiable ? 'true' : 'false'}, ${sqlTextArray(Array.from(derivedAllergens))}, ${sqlStr(item.sourceRef ?? 'BARFiq Seed')}, ${sqlNum(item.confirmationCount)}, null)`,
  );
  lines.push(`  on conflict (slug) where slug is not null do update set`);
  lines.push(
    `    brand = excluded.brand, name_cs = excluded.name_cs, name_en = excluded.name_en, description_cs = excluded.description_cs, description_en = excluded.description_en, item_type = excluded.item_type, verification_status = excluded.verification_status, confirmation_count = greatest(public.catalog_items.confirmation_count, excluded.confirmation_count), is_unverifiable = excluded.is_unverifiable, allergen_groups = excluded.allergen_groups, source_ref = excluded.source_ref, updated_at = now()`,
  );
  lines.push(`  returning id`);
  lines.push(`)`);
  lines.push(
    `insert into public.product_composition_versions (catalog_item_id, version_number, is_composition_complete, lines_json, nutrients_per_100g_json, functional_tags, created_by_user_id)`,
  );
  lines.push(
    `select id, 1, ${comp?.isCompositionComplete ? 'true' : 'false'}, ${sqlStr(compLinesJson)}::jsonb, ${sqlStr(compNutrientsJson)}::jsonb, ${sqlTextArray(compTags)}, null from upserted`,
  );
  lines.push(
    `on conflict (catalog_item_id, version_number) do update set is_composition_complete = excluded.is_composition_complete, lines_json = excluded.lines_json, nutrients_per_100g_json = excluded.nutrients_per_100g_json, functional_tags = excluded.functional_tags;`,
  );
}
lines.push('commit;');

const outPath = resolve(process.cwd(), 'supabase/seed.sql');
writeFileSync(outPath, `${lines.join('\n')}\n`, 'utf8');
console.log(
  `Generated supabase/seed.sql: ${allergenKeys.length} allergens, ${DOG_BREEDS.length} breeds, ${NUTRIENT_DEFINITIONS.length} nutrients, ${FUNCTIONAL_TAG_DEFINITIONS.length} functional tags, ${SEED_INGREDIENTS.length} ingredients, ${SEED_CATALOG_ITEMS.length} catalog items.`,
);
