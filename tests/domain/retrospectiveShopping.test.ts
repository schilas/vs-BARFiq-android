// We verify 30-60 day immutable log audits for Ca:P, Zn, Cu, EPA/DHA deficits, >60% protein overexposure, and retail pack rounding.
import { describe, expect, it } from 'vitest';
import {
  SEED_CATALOG_ITEMS,
  SEED_COMPOSITION_VERSIONS,
  SEED_INGREDIENTS,
} from '../../src/data/catalogSeed';
import { ALL_NUTRIENT_KEYS } from '../../src/data/nutrients';
import { calculateDogNutritionalNeeds } from '../../src/domain/dogNeeds';
import { checkEligibility, type EligibilityCatalogContext } from '../../src/domain/eligibilityEngine';
import { aggregateMealNutrients, extractMealProvenance } from '../../src/domain/nutritionEngine';
import {
  auditFeedingHistory,
  generateCorrectiveShoppingList,
  roundToRetailPack,
} from '../../src/domain/retrospectiveShopping';
import type {
  Dog,
  DogRestriction,
  FeedingSnapshot,
  NutrientKey,
} from '../../src/types/domain';

const ctx: EligibilityCatalogContext = {
  ingredientsById: Object.fromEntries(SEED_INGREDIENTS.map((i) => [i.id, i])),
  catalogItemsById: Object.fromEntries(SEED_CATALOG_ITEMS.map((c) => [c.id, c])),
  compositionVersionsById: Object.fromEntries(SEED_COMPOSITION_VERSIONS.map((v) => [v.id, v])),
  recipeVersionsById: {},
  stockLotsById: {},
};

const sampleDog: Dog = {
  id: 'dog-audit',
  householdId: 'hh-1',
  name: 'Max',
  breedId: 'breed-border-collie',
  sex: 'MALE',
  birthDate: '2023-06-01',
  isNeutered: false,
  photoDataUrl: null,
  photoStoragePath: null,
  currentWeightKg: 20,
  targetWeightKg: 20,
  lifeStage: 'ADULT',
  activityLevel: 'NORMAL',
  bcs: 5,
  mcs: 'NORMAL',
  mealsPerDay: 2,
  isActive: true,
  createdAt: '2026-10-01T00:00:00Z',
  updatedAt: '2026-10-01T00:00:00Z',
  version: 1,
  syncStatus: 'SYNCED',
};

function buildFrozenSnapshot(
  id: string,
  capturedAt: string,
  items: Array<{ refId: string; grams: number }>,
): FeedingSnapshot {
  const lines = items.map((i) => ({ refKind: 'INGREDIENT' as const, refId: i.refId, grams: i.grams }));
  const summary = aggregateMealNutrients(lines, ctx);
  const prov = extractMealProvenance(lines, ctx);
  const nutrientsKnownTotal = {} as Record<NutrientKey, number>;
  const unknown: NutrientKey[] = [];
  const completelyUnknown: NutrientKey[] = [];
  for (const key of ALL_NUTRIENT_KEYS) {
    nutrientsKnownTotal[key] = summary.nutrients[key].knownTotal;
    if (summary.nutrients[key].hasUnknownSources) unknown.push(key);
    if (summary.nutrients[key].isCompletelyUnknown) completelyUnknown.push(key);
  }
  return {
    id,
    feedingEventId: `fe-${id}`,
    householdId: 'hh-1',
    dogId: sampleDog.id,
    dogProfileVersionId: null,
    engineVersion: '2.0.0',
    totalGrams: summary.totalGrams,
    eligibilityStatusAtFeeding: 'SUITABLE',
    nutrientsKnownTotal,
    nutrientsUnknownKeys: unknown,
    nutrientsCompletelyUnknownKeys: completelyUnknown,
    functionalTagsPresent: summary.functionalTags,
    frozenItems: items.map((i) => ({
      refKind: 'INGREDIENT',
      refId: i.refId,
      label: ctx.ingredientsById[i.refId].nameCs,
      grams: i.grams,
      stockLotId: null,
    })),
    caToPRatio: summary.caToPRatio,
    proteinGramsByGroup: prov.proteinGramsByGroup,
    capturedAt,
    syncStatus: 'SYNCED',
  };
}

describe('retrospectiveShopping 30-60d immutable log audit and corrective retail list', () => {
  it('rounds raw shortfall grams up to standard retail pack sizes', () => {
    expect(roundToRetailPack(620, 'MUSCLE_MEAT')).toEqual({
      packSizeGrams: 500,
      packCount: 2,
      roundedGrams: 1000,
    });
    expect(roundToRetailPack(120, 'LIVER')).toEqual({
      packSizeGrams: 250,
      packCount: 1,
      roundedGrams: 250,
    });
    expect(roundToRetailPack(45, 'SUPPLEMENT')).toEqual({
      packSizeGrams: 100,
      packCount: 1,
      roundedGrams: 100,
    });
  });

  it('audits 30-60d immutable snapshots, flags Ca:P/Zn/Cu/EPA-DHA deficits & >60% chicken overexposure, and builds allergen-safe corrective packs', () => {
    // Dog ate ONLY chicken breast for 30 straight days -> severe Ca:P, Zn, Cu, EPA/DHA deficits + 100% (>60%) CHICKEN overexposure!
    const snapshots: FeedingSnapshot[] = [];
    for (let d = 1; d <= 30; d += 1) {
      const dateStr = new Date(Date.parse('2026-12-07T08:00:00Z') - d * 86400000).toISOString();
      snapshots.push(
        buildFrozenSnapshot(`snap-${d}`, dateStr, [{ refId: 'ing-chicken-breast', grams: 500 }]),
      );
    }

    const targets = calculateDogNutritionalNeeds(sampleDog, '2026-12-07');
    const audit = auditFeedingHistory({
      snapshots,
      targets,
      ctx,
      windowDays: 45,
      referenceNowIso: '2026-12-07T12:00:00Z',
    });

    expect(audit.windowDays).toBe(45);
    expect(audit.auditedMealCount).toBe(30);
    const deficitCodes = audit.keyDeficits.map((d) => d.code);
    expect(deficitCodes).toContain('CA_P_RATIO');
    expect(deficitCodes).toContain('ZINC');
    expect(deficitCodes).toContain('COPPER');
    expect(deficitCodes).toContain('EPA_DHA');
    expect(audit.overexposedProteins.map((p) => p.group)).toContain('CHICKEN');
    expect(audit.overexposedProteins[0].sharePercent).toBeGreaterThan(60);

    // Dog also has a confirmed BEEF allergy -> corrective list MUST NOT suggest any BEEF items!
    const restrictions: DogRestriction[] = [
      {
        id: 'r-beef',
        dogId: sampleDog.id,
        householdId: 'hh-1',
        restrictionType: 'CONFIRMED_ALLERGY',
        targetKind: 'ALLERGEN_GROUP',
        ingredientId: null,
        allergenGroup: 'BEEF',
        notes: 'Beef ban',
        createdAt: '2026-12-01T00:00:00Z',
        updatedAt: '2026-12-01T00:00:00Z',
        syncStatus: 'SYNCED',
      },
    ];

    const corrective = generateCorrectiveShoppingList({
      audit,
      dog: sampleDog,
      restrictions,
      stockLots: [],
      activeReservations: [],
      ctx,
      shoppingListId: 'shop-retro-1',
      householdId: 'hh-1',
    });

    expect(corrective.length).toBeGreaterThanOrEqual(3);
    for (const item of corrective) {
      const verdict = checkEligibility(item.refKind, item.refId, restrictions, ctx);
      expect(verdict.status).toBe('SUITABLE');
      // Every item must be rounded cleanly to retail pack multiples.
      expect(item.packSizeGrams).toBeGreaterThan(0);
      expect(item.packCount).toBeGreaterThan(0);
      expect(item.toBuyGrams).toBe(item.packSizeGrams! * item.packCount!);
      expect(item.correctionReason).toBeTruthy();
      // Must not recommend overexposed chicken either!
      const ing = ctx.ingredientsById[item.refId];
      if (ing) {
        expect(ing.allergenGroups).not.toContain('CHICKEN');
      }
    }
  });
});
