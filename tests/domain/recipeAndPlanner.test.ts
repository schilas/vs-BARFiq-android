// We verify recipe versioning, freezer batching, FEFO stock alerts, deterministic auto-planning, and shopping lists.
import { describe, expect, it } from 'vitest';
import {
  SEED_CATALOG_ITEMS,
  SEED_COMPOSITION_VERSIONS,
  SEED_INGREDIENTS,
} from '../../src/data/catalogSeed';
import { calculateDogNutritionalNeeds } from '../../src/domain/dogNeeds';
import { checkEligibility, type EligibilityCatalogContext } from '../../src/domain/eligibilityEngine';
import {
  generateShoppingListFromPlan,
  generateWeeklyPlan,
  optimizeMealPlan,
} from '../../src/domain/mealPlanner';
import {
  calculateBatchPortions,
  createNextRecipeVersion,
  evaluateStockAlerts,
  sortLotsFefo,
} from '../../src/domain/recipeBatching';
import type { Dog, DogRestriction, RecipeVersion, StockLot } from '../../src/types/domain';

function makeContext(stockLots: StockLot[] = []): EligibilityCatalogContext {
  return {
    ingredientsById: Object.fromEntries(SEED_INGREDIENTS.map((i) => [i.id, i])),
    catalogItemsById: Object.fromEntries(SEED_CATALOG_ITEMS.map((c) => [c.id, c])),
    compositionVersionsById: Object.fromEntries(SEED_COMPOSITION_VERSIONS.map((v) => [v.id, v])),
    recipeVersionsById: {},
    stockLotsById: Object.fromEntries(stockLots.map((l) => [l.id, l])),
  };
}

const sampleDog: Dog = {
  id: 'dog-1',
  householdId: 'hh-1',
  name: 'Rex',
  breedId: 'breed-labrador',
  sex: 'MALE',
  birthDate: '2023-01-15',
  isNeutered: false,
  photoDataUrl: null,
  photoStoragePath: null,
  currentWeightKg: 28,
  targetWeightKg: 28,
  lifeStage: 'ADULT',
  activityLevel: 'NORMAL',
  bcs: 5,
  mcs: 'NORMAL',
  mealsPerDay: 2,
  isActive: true,
  createdAt: '2026-12-02T00:00:00Z',
  updatedAt: '2026-12-02T00:00:00Z',
  version: 1,
  syncStatus: 'SYNCED',
};

describe('recipeBatching and FEFO stock alerts', () => {
  it('increments recipe version without mutating previous version and computes exact batch yield portions', () => {
    const v1: RecipeVersion = {
      id: 'rv-1',
      recipeId: 'rec-1',
      versionNumber: 1,
      lines: [
        { id: 'l1', refKind: 'INGREDIENT', refId: 'ing-beef-chuck', grams: 1400 },
        { id: 'l2', refKind: 'INGREDIENT', refId: 'ing-beef-liver', grams: 100 },
      ],
      rawTotalGrams: 1500,
      yieldGrams: 1500,
      defaultPortions: 5,
      notes: 'v1',
      createdAt: '2026-12-01T00:00:00Z',
      syncStatus: 'SYNCED',
    };

    const v2 = createNextRecipeVersion(v1, {
      id: 'rv-2',
      lines: [
        ...v1.lines,
        { id: 'l3', refKind: 'INGREDIENT', refId: 'ing-blueberries', grams: 100 },
      ],
      yieldGrams: 1520, // slight prep loss from 1600 raw
      defaultPortions: 4,
      notes: 'added berries',
      createdAt: '2026-12-02T00:00:00Z',
    });

    expect(v1.versionNumber).toBe(1);
    expect(v1.lines).toHaveLength(2);
    expect(v2.versionNumber).toBe(2);
    expect(v2.rawTotalGrams).toBe(1600);

    const batch = calculateBatchPortions(1600, 1520, 4);
    expect(batch.gramsPerPortion).toBe(380);
    expect(batch.yieldFactor).toBeCloseTo(0.95, 2);
  });

  it('sorts stock lots FEFO and raises expiring and low-stock alerts', () => {
    const lots: StockLot[] = [
      {
        id: 'lot-later',
        householdId: 'hh-1',
        storageLocationId: 'loc-f',
        locationType: 'FREEZER',
        refKind: 'INGREDIENT',
        refId: 'ing-beef-chuck',
        label: 'Beef later',
        batchCode: 'B2',
        initialGrams: 500,
        remainingGrams: 400,
        initialPortions: 2,
        remainingPortions: 2,
        preparedAt: '2026-12-01T00:00:00Z',
        expiresAt: '2027-01-10T00:00:00Z',
        updatedAt: '2026-12-01T00:00:00Z',
        version: 1,
        syncStatus: 'SYNCED',
      },
      {
        id: 'lot-soon',
        householdId: 'hh-1',
        storageLocationId: 'loc-r',
        locationType: 'FRIDGE',
        refKind: 'INGREDIENT',
        refId: 'ing-beef-chuck',
        label: 'Beef soon',
        batchCode: 'B1',
        initialGrams: 300,
        remainingGrams: 300,
        initialPortions: 1,
        remainingPortions: 1,
        preparedAt: '2026-12-01T00:00:00Z',
        expiresAt: '2026-12-04T00:00:00Z',
        updatedAt: '2026-12-01T00:00:00Z',
        version: 1,
        syncStatus: 'SYNCED',
      },
    ];

    const sorted = sortLotsFefo(lots);
    expect(sorted[0].id).toBe('lot-soon');

    const alerts = evaluateStockAlerts(lots, 500, '2026-12-02T00:00:00Z');
    expect(alerts.expiringSoonLots.map((l) => l.id)).toContain('lot-soon');
    expect(alerts.isLowStock).toBe(true); // 700g / 500g per day = 1.4 days (< 3 days)
  });
});

describe('mealPlanner strict safety and determinism (DoD #3)', () => {
  it('produces identical deterministic weekly plans and strictly excludes FORBIDDEN and CANNOT_VERIFY items', () => {
    const expiringForbiddenLot: StockLot = {
      id: 'lot-chicken-expiring',
      householdId: 'hh-1',
      storageLocationId: 'loc-r',
      locationType: 'FRIDGE',
      refKind: 'INGREDIENT',
      refId: 'ing-chicken-breast',
      label: 'Expiring Chicken',
      batchCode: 'C1',
      initialGrams: 1000,
      remainingGrams: 1000,
      initialPortions: 4,
      remainingPortions: 4,
      preparedAt: '2026-12-01T00:00:00Z',
      expiresAt: '2026-12-03T00:00:00Z',
      updatedAt: '2026-12-01T00:00:00Z',
      version: 1,
      syncStatus: 'SYNCED',
    };
    const expiringUnverifiableLot: StockLot = {
      id: 'lot-mystery-can',
      householdId: 'hh-1',
      storageLocationId: 'loc-p',
      locationType: 'PANTRY',
      refKind: 'CATALOG_ITEM',
      refId: 'cat-incomplete-derivatives-can',
      label: 'Mystery Derivatives Can',
      batchCode: 'M1',
      initialGrams: 1000,
      remainingGrams: 1000,
      initialPortions: 4,
      remainingPortions: 4,
      preparedAt: '2026-12-01T00:00:00Z',
      expiresAt: '2026-12-03T00:00:00Z',
      updatedAt: '2026-12-01T00:00:00Z',
      version: 1,
      syncStatus: 'SYNCED',
    };
    const safeBeefLot: StockLot = {
      id: 'lot-beef-safe',
      householdId: 'hh-1',
      storageLocationId: 'loc-f',
      locationType: 'FREEZER',
      refKind: 'INGREDIENT',
      refId: 'ing-beef-chuck',
      label: 'Beef Chuck Freezer',
      batchCode: 'BF1',
      initialGrams: 1500,
      remainingGrams: 1500,
      initialPortions: 5,
      remainingPortions: 5,
      preparedAt: '2026-12-01T00:00:00Z',
      expiresAt: '2026-12-20T00:00:00Z',
      updatedAt: '2026-12-01T00:00:00Z',
      version: 1,
      syncStatus: 'SYNCED',
    };

    const stockLots = [expiringForbiddenLot, expiringUnverifiableLot, safeBeefLot];
    const ctx = makeContext(stockLots);
    const restrictions: DogRestriction[] = [
      {
        id: 'r-poultry',
        dogId: sampleDog.id,
        householdId: sampleDog.householdId,
        restrictionType: 'CONFIRMED_ALLERGY',
        targetKind: 'ALLERGEN_GROUP',
        ingredientId: null,
        allergenGroup: 'POULTRY',
        notes: 'Confirmed itching from poultry',
        createdAt: '2026-12-01T00:00:00Z',
        updatedAt: '2026-12-01T00:00:00Z',
        syncStatus: 'SYNCED',
      },
    ];

    const targets = calculateDogNutritionalNeeds(sampleDog, '2026-12-02');
    const runA = generateWeeklyPlan({
      dog: sampleDog,
      targets,
      restrictions,
      stockLots,
      ctx,
      startDate: '2026-12-03',
      days: 7,
      planId: 'plan-1',
    });
    const runB = generateWeeklyPlan({
      dog: sampleDog,
      targets,
      restrictions,
      stockLots,
      ctx,
      startDate: '2026-12-03',
      days: 7,
      planId: 'plan-1',
    });

    // Strict determinism: identical inputs always produce identical plans.
    expect(runA).toEqual(runB);
    expect(runA.meals.length).toBe(14); // 7 days * 2 meals/day

    // Hard safety invariant: ZERO FORBIDDEN or CANNOT_VERIFY items anywhere!
    for (const meal of runA.meals) {
      for (const item of meal.items) {
        const verdict = checkEligibility(item.refKind, item.refId, restrictions, ctx);
        expect(verdict.status).not.toBe('FORBIDDEN');
        expect(verdict.status).not.toBe('CANNOT_VERIFY');
      }
    }

    // Shopping list deducts safe beef stock (1500g) and NEVER contains FORBIDDEN/CANNOT_VERIFY items!
    const shopping = generateShoppingListFromPlan(
      runA.meals,
      stockLots,
      restrictions,
      ctx,
      'list-1',
      sampleDog.householdId,
    );
    expect(shopping.length).toBeGreaterThan(0);
    for (const row of shopping) {
      const verdict = checkEligibility(row.refKind, row.refId, restrictions, ctx);
      expect(verdict.status).not.toBe('FORBIDDEN');
      expect(verdict.status).not.toBe('CANNOT_VERIFY');
      expect(row.manualPrice).toBeNull();
    }
    const beefRow = shopping.find((r) => r.refId === 'ing-beef-chuck');
    if (beefRow) {
      expect(beefRow.inStockGrams).toBe(1500);
      expect(beefRow.toBuyGrams).toBe(Math.max(0, beefRow.requiredGrams - 1500));
    }
  });

  it('optimizes an existing draft plan by replacing unsafe items with safe alternatives', () => {
    const ctx = makeContext();
    const restrictions: DogRestriction[] = [
      {
        id: 'r-poultry',
        dogId: sampleDog.id,
        householdId: sampleDog.householdId,
        restrictionType: 'CONFIRMED_ALLERGY',
        targetKind: 'ALLERGEN_GROUP',
        ingredientId: null,
        allergenGroup: 'POULTRY',
        notes: '',
        createdAt: '2026-12-01T00:00:00Z',
        updatedAt: '2026-12-01T00:00:00Z',
        syncStatus: 'SYNCED',
      },
    ];
    const targets = calculateDogNutritionalNeeds(sampleDog, '2026-12-02');
    const badDraft = [
      {
        id: 'm-1',
        mealPlanId: 'p-1',
        dogId: sampleDog.id,
        plannedDate: '2026-12-03',
        mealSlot: 1,
        items: [
          {
            id: 'i-bad',
            refKind: 'INGREDIENT' as const,
            refId: 'ing-chicken-breast',
            label: 'Chicken breast',
            grams: 250,
            eligibilityAtPlanTime: 'FORBIDDEN' as const,
          },
        ],
        needsReview: true,
        reviewReason: 'Poultry allergy',
      },
    ];

    const optimized = optimizeMealPlan(badDraft, {
      dog: sampleDog,
      targets,
      restrictions,
      stockLots: [],
      ctx,
      startDate: '2026-12-03',
      days: 1,
      planId: 'p-1',
    });

    expect(optimized[0].needsReview).toBe(false);
    for (const item of optimized[0].items) {
      const verdict = checkEligibility(item.refKind, item.refId, restrictions, ctx);
      expect(verdict.status).toBe('SUITABLE');
    }
  });

  it('enforces PREY 80/10/10, Monoprotein filtering, and custom meal slot routines (Morning=Bones, Evening=Muscle)', () => {
    const ctx = makeContext();

    // 1. Custom meal slot routines + PREY 80/10/10: Morning gets ONLY bones, Evening gets ONLY muscle + organs, zero plants!
    const preyDog: Dog = {
      ...sampleDog,
      dietStyle: 'PREY_80_10_10',
      mealsPerDay: 2,
      mealSlotRoutines: [
        { slotNumber: 1, name: 'Morning Bones', allowedCategories: ['RAW_MEATY_BONE'] },
        {
          slotNumber: 2,
          name: 'Evening Muscle & Organs',
          allowedCategories: ['MUSCLE_MEAT', 'LIVER', 'SECRETING_ORGAN'],
        },
      ],
    };
    const preyTargets = calculateDogNutritionalNeeds(preyDog, '2026-12-07');
    const preyPlan = generateWeeklyPlan({
      dog: preyDog,
      targets: preyTargets,
      restrictions: [],
      stockLots: [],
      ctx,
      startDate: '2026-12-07',
      days: 3,
      planId: 'plan-prey',
    });

    expect(preyPlan.meals).toHaveLength(6);
    const morningMeals = preyPlan.meals.filter((m) => m.mealSlot === 1);
    const eveningMeals = preyPlan.meals.filter((m) => m.mealSlot === 2);

    for (const m of morningMeals) {
      expect(m.slotName).toBe('Morning Bones');
      expect(m.items.length).toBeGreaterThan(0);
      for (const item of m.items) {
        const ing = ctx.ingredientsById[item.refId];
        expect(ing.category).toBe('RAW_MEATY_BONE');
      }
    }
    for (const m of eveningMeals) {
      expect(m.slotName).toBe('Evening Muscle & Organs');
      expect(m.items.length).toBeGreaterThan(0);
      for (const item of m.items) {
        const ing = ctx.ingredientsById[item.refId];
        expect(['MUSCLE_MEAT', 'LIVER', 'SECRETING_ORGAN']).toContain(ing.category);
        expect(['VEGETABLE', 'FRUIT', 'DAIRY_FERMENTED']).not.toContain(ing.category);
      }
    }

    // 2. Monoprotein mode (LAMB): every animal-derived item MUST belong exclusively to LAMB!
    const monoDog: Dog = {
      ...sampleDog,
      dietStyle: 'MONOPROTEIN',
      monoproteinSource: 'LAMB',
      mealsPerDay: 2,
    };
    const monoTargets = calculateDogNutritionalNeeds(monoDog, '2026-12-07');
    const monoPlan = generateWeeklyPlan({
      dog: monoDog,
      targets: monoTargets,
      restrictions: [],
      stockLots: [],
      ctx,
      startDate: '2026-12-07',
      days: 3,
      planId: 'plan-mono',
    });

    expect(monoPlan.meals.length).toBe(6);
    for (const meal of monoPlan.meals) {
      for (const item of meal.items) {
        const ing = ctx.ingredientsById[item.refId];
        if (ing && ing.allergenGroups.length > 0) {
          expect(ing.allergenGroups).toContain('LAMB');
        }
      }
    }
  });
});
