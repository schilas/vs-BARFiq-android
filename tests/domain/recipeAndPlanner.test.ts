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
import type {
  Dog,
  DogRestriction,
  RecipeVersion,
  StockLot,
  StockReservation,
} from '../../src/types/domain';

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

  it('optimizes an existing draft plan by replacing unsafe items with safe stocked alternatives', () => {
    const safeBeefLot: StockLot = {
      id: 'lot-beef-opt',
      householdId: sampleDog.householdId,
      storageLocationId: 'loc-f',
      locationType: 'FREEZER',
      refKind: 'INGREDIENT',
      refId: 'ing-beef-chuck',
      label: 'Beef Chuck Freezer',
      batchCode: 'OPT-1',
      initialGrams: 1000,
      remainingGrams: 1000,
      initialPortions: 4,
      remainingPortions: 4,
      preparedAt: '2026-12-01T00:00:00Z',
      expiresAt: '2027-01-20T00:00:00Z',
      updatedAt: '2026-12-01T00:00:00Z',
      version: 1,
      syncStatus: 'SYNCED',
    };
    const ctx = makeContext([safeBeefLot]);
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
      stockLots: [safeBeefLot],
      ctx,
      startDate: '2026-12-03',
      days: 1,
      planId: 'p-1',
    });

    expect(optimized[0].needsReview).toBe(false);
    expect(optimized[0].items.length).toBeGreaterThan(0);
    for (const item of optimized[0].items) {
      expect(item.refKind).toBe('STOCK_LOT');
      expect(item.refId).toBe(safeBeefLot.id);
      const verdict = checkEligibility(item.refKind, item.refId, restrictions, ctx);
      expect(verdict.status).toBe('SUITABLE');
    }
  });

  it('enforces PREY 80/10/10, Monoprotein filtering, and custom meal slot routines (Morning=Bones, Evening=Muscle) strictly from stock', () => {
    const stockLots: StockLot[] = [
      {
        id: 'lot-lamb-ribs',
        householdId: sampleDog.householdId,
        storageLocationId: 'loc-f',
        locationType: 'FREEZER',
        refKind: 'INGREDIENT',
        refId: 'ing-lamb-ribs',
        label: 'Lamb ribs stock',
        batchCode: 'S-1',
        initialGrams: 3000,
        remainingGrams: 3000,
        initialPortions: 10,
        remainingPortions: 10,
        preparedAt: '2026-12-01T00:00:00Z',
        expiresAt: '2027-02-01T00:00:00Z',
        updatedAt: '2026-12-01T00:00:00Z',
        version: 1,
        syncStatus: 'SYNCED',
      },
      {
        id: 'lot-lamb-shoulder',
        householdId: sampleDog.householdId,
        storageLocationId: 'loc-f',
        locationType: 'FREEZER',
        refKind: 'INGREDIENT',
        refId: 'ing-lamb-shoulder',
        label: 'Lamb shoulder stock',
        batchCode: 'S-2',
        initialGrams: 3000,
        remainingGrams: 3000,
        initialPortions: 10,
        remainingPortions: 10,
        preparedAt: '2026-12-01T00:00:00Z',
        expiresAt: '2027-02-01T00:00:00Z',
        updatedAt: '2026-12-01T00:00:00Z',
        version: 1,
        syncStatus: 'SYNCED',
      },
      {
        id: 'lot-beef-chuck',
        householdId: sampleDog.householdId,
        storageLocationId: 'loc-f',
        locationType: 'FREEZER',
        refKind: 'INGREDIENT',
        refId: 'ing-beef-chuck',
        label: 'Beef chuck stock',
        batchCode: 'S-3',
        initialGrams: 3000,
        remainingGrams: 3000,
        initialPortions: 10,
        remainingPortions: 10,
        preparedAt: '2026-12-01T00:00:00Z',
        expiresAt: '2027-02-01T00:00:00Z',
        updatedAt: '2026-12-01T00:00:00Z',
        version: 1,
        syncStatus: 'SYNCED',
      },
      {
        id: 'lot-beef-liver',
        householdId: sampleDog.householdId,
        storageLocationId: 'loc-f',
        locationType: 'FREEZER',
        refKind: 'INGREDIENT',
        refId: 'ing-beef-liver',
        label: 'Beef liver stock',
        batchCode: 'S-4',
        initialGrams: 1000,
        remainingGrams: 1000,
        initialPortions: 10,
        remainingPortions: 10,
        preparedAt: '2026-12-01T00:00:00Z',
        expiresAt: '2027-02-01T00:00:00Z',
        updatedAt: '2026-12-01T00:00:00Z',
        version: 1,
        syncStatus: 'SYNCED',
      },
      {
        id: 'lot-beef-kidney',
        householdId: sampleDog.householdId,
        storageLocationId: 'loc-f',
        locationType: 'FREEZER',
        refKind: 'INGREDIENT',
        refId: 'ing-beef-kidney',
        label: 'Beef kidney stock',
        batchCode: 'S-5',
        initialGrams: 1000,
        remainingGrams: 1000,
        initialPortions: 10,
        remainingPortions: 10,
        preparedAt: '2026-12-01T00:00:00Z',
        expiresAt: '2027-02-01T00:00:00Z',
        updatedAt: '2026-12-01T00:00:00Z',
        version: 1,
        syncStatus: 'SYNCED',
      },
      {
        id: 'lot-carrot',
        householdId: sampleDog.householdId,
        storageLocationId: 'loc-r',
        locationType: 'FRIDGE',
        refKind: 'INGREDIENT',
        refId: 'ing-carrot',
        label: 'Carrot stock',
        batchCode: 'S-6',
        initialGrams: 1000,
        remainingGrams: 1000,
        initialPortions: 10,
        remainingPortions: 10,
        preparedAt: '2026-12-01T00:00:00Z',
        expiresAt: '2027-02-01T00:00:00Z',
        updatedAt: '2026-12-01T00:00:00Z',
        version: 1,
        syncStatus: 'SYNCED',
      },
    ];
    const ctx = makeContext(stockLots);

    // 1. Custom meal slot routines + PREY 80/10/10: Morning gets ONLY stocked bones, Evening gets ONLY stocked muscle + organs, zero plants!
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
      stockLots,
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
        expect(item.refKind).toBe('STOCK_LOT');
        const lot = ctx.stockLotsById[item.refId];
        const ing = ctx.ingredientsById[lot.refId];
        expect(ing.category).toBe('RAW_MEATY_BONE');
      }
    }
    for (const m of eveningMeals) {
      expect(m.slotName).toBe('Evening Muscle & Organs');
      expect(m.items.length).toBeGreaterThan(0);
      for (const item of m.items) {
        expect(item.refKind).toBe('STOCK_LOT');
        const lot = ctx.stockLotsById[item.refId];
        const ing = ctx.ingredientsById[lot.refId];
        expect(['MUSCLE_MEAT', 'LIVER', 'SECRETING_ORGAN']).toContain(ing.category);
        expect(['VEGETABLE', 'FRUIT', 'DAIRY_FERMENTED']).not.toContain(ing.category);
      }
    }

    // 2. Monoprotein mode (LAMB): every animal-derived stocked item MUST belong exclusively to LAMB!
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
      stockLots,
      ctx,
      startDate: '2026-12-07',
      days: 3,
      planId: 'plan-mono',
    });

    expect(monoPlan.meals.length).toBe(6);
    const monoItems = monoPlan.meals.flatMap((m) => m.items);
    expect(monoItems.length).toBeGreaterThan(0);
    for (const item of monoItems) {
      expect(item.refKind).toBe('STOCK_LOT');
      const lot = ctx.stockLotsById[item.refId];
      const ing = ctx.ingredientsById[lot.refId];
      if (ing && ing.allergenGroups.length > 0) {
        expect(ing.allergenGroups).toContain('LAMB');
      }
    }
  });
});

describe('mealPlanner strict stock-only invariants', () => {
  const makeLot = (
    id: string,
    refId: string,
    remainingGrams: number,
    overrides: Partial<StockLot> = {},
  ): StockLot => ({
    id,
    householdId: sampleDog.householdId,
    storageLocationId: 'loc-freezer',
    locationType: 'FREEZER',
    refKind: 'INGREDIENT',
    refId,
    label: `Stock ${refId}`,
    batchCode: `B-${id}`,
    initialGrams: remainingGrams,
    remainingGrams,
    initialPortions: Math.max(1, Math.round(remainingGrams / 200)),
    remainingPortions: Math.max(1, Math.round(remainingGrams / 200)),
    preparedAt: '2026-12-01T00:00:00Z',
    expiresAt: '2027-01-30T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
    version: 1,
    syncStatus: 'SYNCED',
    ...overrides,
  });

  it('uses ONLY stocked active-household lots when stocked and unstocked catalog items are both present (standard & custom routines)', () => {
    const beefLot = makeLot('lot-beef-only', 'ing-beef-chuck', 800);
    const otherHouseholdLot = makeLot('lot-other-hh', 'ing-lamb-shoulder', 2000, {
      householdId: 'hh-other',
    });
    const stockLots = [beefLot, otherHouseholdLot];
    const ctx = makeContext(stockLots);
    const targets = calculateDogNutritionalNeeds(sampleDog, '2026-12-07');

    // Standard slots
    const stdPlan = generateWeeklyPlan({
      dog: sampleDog,
      targets,
      restrictions: [],
      stockLots,
      ctx,
      startDate: '2026-12-07',
      days: 3,
      planId: 'plan-stock-only-std',
    });

    const stdItems = stdPlan.meals.flatMap((m) => m.items);
    expect(stdItems.length).toBeGreaterThan(0);
    for (const item of stdItems) {
      expect(item.refKind).toBe('STOCK_LOT');
      expect(item.refId).toBe(beefLot.id);
    }

    // Custom meal slot routines (must NOT inject unstocked eggshell, veggies, fruits, or dairy)
    const routineDog: Dog = {
      ...sampleDog,
      mealSlotRoutines: [
        { slotNumber: 1, name: 'Bones & Veg', allowedCategories: ['RAW_MEATY_BONE', 'VEGETABLE', 'FRUIT', 'DAIRY_FERMENTED'] },
        { slotNumber: 2, name: 'Muscle', allowedCategories: ['MUSCLE_MEAT', 'LIVER', 'SECRETING_ORGAN'] },
      ],
    };
    const customPlan = generateWeeklyPlan({
      dog: routineDog,
      targets,
      restrictions: [],
      stockLots,
      ctx,
      startDate: '2026-12-07',
      days: 3,
      planId: 'plan-stock-only-custom',
    });

    const customItems = customPlan.meals.flatMap((m) => m.items);
    expect(customItems.length).toBeGreaterThan(0);
    for (const item of customItems) {
      expect(item.refKind).toBe('STOCK_LOT');
      expect(item.refId).toBe(beefLot.id);
    }
  });

  it('enforces allocatedGrams <= unreservedGrams with zero unstocked fallback when stock is insufficient', () => {
    const smallBeefLot = makeLot('lot-small-beef', 'ing-beef-chuck', 220);
    const smallBoneLot = makeLot('lot-small-bone', 'ing-lamb-ribs', 80);
    const stockLots = [smallBeefLot, smallBoneLot];
    const ctx = makeContext(stockLots);
    const targets = calculateDogNutritionalNeeds(sampleDog, '2026-12-07');

    const result = generateWeeklyPlan({
      dog: sampleDog,
      targets,
      restrictions: [],
      stockLots,
      ctx,
      startDate: '2026-12-07',
      days: 7,
      planId: 'plan-shortfall',
    });

    const allocatedByLot = new Map<string, number>();
    for (const meal of result.meals) {
      for (const item of meal.items) {
        expect(item.refKind).toBe('STOCK_LOT');
        allocatedByLot.set(item.refId, (allocatedByLot.get(item.refId) ?? 0) + item.grams);
      }
    }

    expect(allocatedByLot.get(smallBeefLot.id) ?? 0).toBeLessThanOrEqual(220);
    expect(allocatedByLot.get(smallBoneLot.id) ?? 0).toBeLessThanOrEqual(80);
    expect(result.reservedAllocations.every((a) => a.grams > 0)).toBe(true);
  });

  it('excludes stock locked by active reservations from new plans and from optimizeMealPlan', () => {
    const lockedBeefLot = makeLot('lot-locked-beef', 'ing-beef-chuck', 500);
    const partialLambLot = makeLot('lot-partial-lamb', 'ing-lamb-shoulder', 400);
    const stockLots = [lockedBeefLot, partialLambLot];
    const ctx = makeContext(stockLots);
    const targets = calculateDogNutritionalNeeds(sampleDog, '2026-12-07');

    const activeReservations: StockReservation[] = [
      {
        id: 'res-1',
        householdId: sampleDog.householdId,
        stockLotId: lockedBeefLot.id,
        mealPlanId: 'other-plan',
        plannedMealId: 'other-meal',
        dogId: 'other-dog',
        reservedGrams: 500, // 100% locked
        status: 'ACTIVE',
        lockToken: 'lock-1',
        createdAt: '2026-12-07T00:00:00Z',
        expiresAt: '2026-12-14T23:59:59Z',
        syncStatus: 'SYNCED',
      },
      {
        id: 'res-2',
        householdId: sampleDog.householdId,
        stockLotId: partialLambLot.id,
        mealPlanId: 'other-plan',
        plannedMealId: 'other-meal-2',
        dogId: 'other-dog',
        reservedGrams: 300, // Only 100g unreserved
        status: 'ACTIVE',
        lockToken: 'lock-2',
        createdAt: '2026-12-07T00:00:00Z',
        expiresAt: '2026-12-14T23:59:59Z',
        syncStatus: 'SYNCED',
      },
    ];

    const result = generateWeeklyPlan({
      dog: sampleDog,
      targets,
      restrictions: [],
      stockLots,
      activeReservations,
      ctx,
      startDate: '2026-12-07',
      days: 3,
      planId: 'plan-reserved-check',
    });

    const allocatedByLot = new Map<string, number>();
    for (const item of result.meals.flatMap((m) => m.items)) {
      expect(item.refKind).toBe('STOCK_LOT');
      allocatedByLot.set(item.refId, (allocatedByLot.get(item.refId) ?? 0) + item.grams);
    }

    expect(allocatedByLot.get(lockedBeefLot.id) ?? 0).toBe(0);
    expect(allocatedByLot.get(partialLambLot.id) ?? 0).toBeLessThanOrEqual(100);

    // optimizeMealPlan must also honor activeReservations and never fabricate unstocked items
    const badDraft = [
      {
        id: 'm-opt-1',
        mealPlanId: 'p-opt',
        dogId: sampleDog.id,
        plannedDate: '2026-12-07',
        mealSlot: 1,
        items: [
          {
            id: 'i-unstocked',
            refKind: 'INGREDIENT' as const,
            refId: 'ing-beef-chuck',
            label: 'Unstocked beef',
            grams: 250,
            eligibilityAtPlanTime: 'SUITABLE' as const,
          },
        ],
        needsReview: true,
        reviewReason: 'Needs stock check',
      },
    ];

    const optimized = optimizeMealPlan(badDraft, {
      dog: sampleDog,
      targets,
      restrictions: [],
      stockLots,
      activeReservations,
      ctx,
      startDate: '2026-12-07',
      days: 1,
      planId: 'p-opt',
    });

    const optAllocated = new Map<string, number>();
    for (const item of optimized.flatMap((m) => m.items)) {
      expect(item.refKind).toBe('STOCK_LOT');
      optAllocated.set(item.refId, (optAllocated.get(item.refId) ?? 0) + item.grams);
    }
    expect(optAllocated.get(lockedBeefLot.id) ?? 0).toBe(0);
    expect(optAllocated.get(partialLambLot.id) ?? 0).toBeLessThanOrEqual(100);
  });

  it('produces zero fabricated meals and clean empty state when household stock is empty', () => {
    const ctx = makeContext([]);
    const targets = calculateDogNutritionalNeeds(sampleDog, '2026-12-07');

    const emptyPlan = generateWeeklyPlan({
      dog: sampleDog,
      targets,
      restrictions: [],
      stockLots: [],
      ctx,
      startDate: '2026-12-07',
      days: 7,
      planId: 'plan-empty-stock',
    });

    expect(emptyPlan.meals.flatMap((m) => m.items)).toHaveLength(0);
    expect(emptyPlan.reservedAllocations).toHaveLength(0);

    const optimizedEmpty = optimizeMealPlan(
      [
        {
          id: 'm-empty-1',
          mealPlanId: 'p-empty',
          dogId: sampleDog.id,
          plannedDate: '2026-12-07',
          mealSlot: 1,
          items: [
            {
              id: 'i-bad',
              refKind: 'INGREDIENT',
              refId: 'ing-chicken-breast',
              label: 'Chicken breast',
              grams: 250,
              eligibilityAtPlanTime: 'FORBIDDEN',
            },
          ],
          needsReview: true,
          reviewReason: 'Allergy',
        },
      ],
      {
        dog: sampleDog,
        targets,
        restrictions: [],
        stockLots: [],
        ctx,
        startDate: '2026-12-07',
        days: 1,
        planId: 'p-empty',
      },
    );

    expect(optimizedEmpty.flatMap((m) => m.items)).toHaveLength(0);
  });

  it('never schedules a stock lot on meal dates after its expiration date (CQ-2)', () => {
    const soonExpiringBeef: StockLot = {
      id: 'lot-beef-day2',
      householdId: sampleDog.householdId,
      storageLocationId: 'loc-f',
      locationType: 'FRIDGE',
      refKind: 'INGREDIENT',
      refId: 'ing-beef-chuck',
      label: 'Expiring Beef Day 2',
      batchCode: 'EXP-2',
      initialGrams: 5000,
      remainingGrams: 5000,
      initialPortions: 10,
      remainingPortions: 10,
      preparedAt: '2026-12-01T00:00:00Z',
      expiresAt: '2026-12-09T00:00:00Z',
      updatedAt: '2026-12-01T00:00:00Z',
      version: 1,
      syncStatus: 'SYNCED',
    };
    const ctx = makeContext([soonExpiringBeef]);
    const targets = calculateDogNutritionalNeeds(sampleDog, '2026-12-07');

    const plan = generateWeeklyPlan({
      dog: sampleDog,
      targets,
      restrictions: [],
      stockLots: [soonExpiringBeef],
      ctx,
      startDate: '2026-12-07',
      days: 7,
      planId: 'plan-expiry-check',
    });

    const mealsAfterExpiry = plan.meals.filter((m) => m.plannedDate > '2026-12-09');
    expect(mealsAfterExpiry.length).toBeGreaterThan(0);
    for (const meal of mealsAfterExpiry) {
      expect(meal.items.some((i) => i.refId === soonExpiringBeef.id)).toBe(false);
    }
  });

  it('excludes expired and reserved stock lots from shopping list inStockGrams (CQ-3)', () => {
    const expiredBeef: StockLot = {
      id: 'lot-expired-beef',
      householdId: sampleDog.householdId,
      storageLocationId: 'loc-f',
      locationType: 'FRIDGE',
      refKind: 'INGREDIENT',
      refId: 'ing-beef-chuck',
      label: 'Expired Beef',
      batchCode: 'OLD-1',
      initialGrams: 2000,
      remainingGrams: 2000,
      initialPortions: 4,
      remainingPortions: 4,
      preparedAt: '2026-11-01T00:00:00Z',
      expiresAt: '2026-12-01T00:00:00Z',
      updatedAt: '2026-11-01T00:00:00Z',
      version: 1,
      syncStatus: 'SYNCED',
    };
    const freshBeef: StockLot = {
      ...expiredBeef,
      id: 'lot-fresh-beef',
      label: 'Fresh Beef',
      remainingGrams: 500,
      expiresAt: '2027-01-15T00:00:00Z',
    };
    const ctx = makeContext([expiredBeef, freshBeef]);
    const meals = [
      {
        id: 'm-shop-1',
        mealPlanId: 'p-shop',
        dogId: sampleDog.id,
        plannedDate: '2026-12-10',
        mealSlot: 1,
        items: [
          {
            id: 'i-1',
            refKind: 'INGREDIENT' as const,
            refId: 'ing-beef-chuck',
            label: 'Hovězí',
            grams: 600,
            eligibilityAtPlanTime: 'SUITABLE' as const,
          },
        ],
        needsReview: false,
        reviewReason: null,
      },
    ];
    const reservations = [
      {
        id: 'res-1',
        householdId: sampleDog.householdId,
        stockLotId: freshBeef.id,
        mealPlanId: 'other-plan',
        plannedMealId: null,
        dogId: sampleDog.id,
        reservedGrams: 300,
        status: 'ACTIVE' as const,
        lockToken: 'lock-other',
        createdAt: '2026-12-07T00:00:00Z',
        expiresAt: '2026-12-15T00:00:00Z',
        syncStatus: 'SYNCED' as const,
      },
    ];

    const list = generateShoppingListFromPlan(
      meals,
      [expiredBeef, freshBeef],
      [],
      ctx,
      'shop-1',
      sampleDog.householdId,
      reservations,
      '2026-12-07T00:00:00Z',
    );
    const beefRow = list.find((item) => item.refId === 'ing-beef-chuck');
    expect(beefRow).toBeDefined();
    expect(beefRow?.inStockGrams).toBe(200); // 500g fresh - 300g reserved; 2000g expired ignored!
    expect(beefRow?.toBuyGrams).toBe(400);
    expect(beefRow?.isPurchased).toBe(false);
  });

  it('drops mid-week expired lots and diet-style violations in optimizeMealPlan and never shrinks muscle for expired fish', () => {
    // 1. Mid-week expired beef lot (valid on startDate 2026-12-07, expired before meal on 2026-12-10)
    const midWeekBeef = makeLot('lot-midweek-beef', 'ing-beef-chuck', 1000, {
      expiresAt: '2026-12-08T00:00:00Z',
    });
    // 2. Commercial beef mix lot when dog is MONOPROTEIN: LAMB
    const commercialBeefLot = makeLot('lot-comm-beef', 'cat-imp-hovezi-s-droby-special', 1000, {
      refKind: 'CATALOG_ITEM',
      expiresAt: '2027-01-30T00:00:00Z',
    });
    // 3. Plant stock lot when dog is PREY_80_10_10
    const carrotLot = makeLot('lot-prey-carrot', 'ing-carrot', 500, {
      expiresAt: '2027-01-30T00:00:00Z',
    });
    // 4. Fresh lamb lot
    const freshLamb = makeLot('lot-fresh-lamb', 'ing-lamb-shoulder', 1000, {
      expiresAt: '2027-01-30T00:00:00Z',
    });

    const stockLots = [midWeekBeef, commercialBeefLot, carrotLot, freshLamb];
    const ctx = makeContext(stockLots);

    const monoPreyDog: Dog = {
      ...sampleDog,
      dietStyle: 'MONOPROTEIN',
      monoproteinSource: 'LAMB',
    };
    const monoTargets = calculateDogNutritionalNeeds(monoPreyDog, '2026-12-07');

    const optimizedMono = optimizeMealPlan(
      [
        {
          id: 'm-opt-exp',
          mealPlanId: 'p-opt-exp',
          dogId: monoPreyDog.id,
          plannedDate: '2026-12-10',
          mealSlot: 1,
          items: [
            {
              id: 'i-exp',
              refKind: 'STOCK_LOT',
              refId: midWeekBeef.id,
              label: midWeekBeef.label,
              grams: 200,
              eligibilityAtPlanTime: 'SUITABLE',
            },
            {
              id: 'i-comm',
              refKind: 'STOCK_LOT',
              refId: commercialBeefLot.id,
              label: commercialBeefLot.label,
              grams: 150,
              eligibilityAtPlanTime: 'SUITABLE',
            },
          ],
          needsReview: true,
          reviewReason: 'Review',
        },
      ],
      {
        dog: monoPreyDog,
        targets: monoTargets,
        restrictions: [],
        stockLots,
        ctx,
        startDate: '2026-12-07',
        days: 4,
        planId: 'p-opt-exp',
      },
    );

    const keptIds = optimizedMono[0].items.map((i) => i.refId);
    expect(keptIds).not.toContain(midWeekBeef.id);
    expect(keptIds).not.toContain(commercialBeefLot.id);
    expect(keptIds).toContain(freshLamb.id);

    // PREY_80_10_10 must drop vegetable lots during optimizeMealPlan
    const preyDog: Dog = { ...sampleDog, dietStyle: 'PREY_80_10_10' };
    const preyTargets = calculateDogNutritionalNeeds(preyDog, '2026-12-07');
    const optimizedPrey = optimizeMealPlan(
      [
        {
          id: 'm-opt-prey',
          mealPlanId: 'p-opt-prey',
          dogId: preyDog.id,
          plannedDate: '2026-12-07',
          mealSlot: 1,
          items: [
            {
              id: 'i-carrot',
              refKind: 'STOCK_LOT',
              refId: carrotLot.id,
              label: carrotLot.label,
              grams: 100,
              eligibilityAtPlanTime: 'SUITABLE',
            },
          ],
          needsReview: false,
          reviewReason: null,
        },
      ],
      {
        dog: preyDog,
        targets: preyTargets,
        restrictions: [],
        stockLots: [carrotLot, freshLamb],
        ctx: makeContext([carrotLot, freshLamb]),
        startDate: '2026-12-07',
        days: 1,
        planId: 'p-opt-prey',
      },
    );
    expect(optimizedPrey[0].items.some((i) => i.refId === carrotLot.id)).toBe(false);

    // Expired oily fish on day 2 must NOT shrink muscle meat allocation on day 2
    const expiredFish = makeLot('lot-exp-fish', 'ing-salmon-fillet', 500, {
      expiresAt: '2026-12-07T00:00:00Z',
    });
    const bigBeef = makeLot('lot-big-beef', 'ing-beef-chuck', 5000, {
      expiresAt: '2027-01-30T00:00:00Z',
    });
    const fishPlanTargets = calculateDogNutritionalNeeds(sampleDog, '2026-12-07');
    const fishPlan = generateWeeklyPlan({
      dog: sampleDog,
      targets: fishPlanTargets,
      restrictions: [],
      stockLots: [expiredFish, bigBeef],
      ctx: makeContext([expiredFish, bigBeef]),
      startDate: '2026-12-07',
      days: 2,
      planId: 'plan-fish-exp',
    });
    const day2Evening = fishPlan.meals.find(
      (m) => m.plannedDate === '2026-12-08' && m.mealSlot === 2,
    )!;
    const expectedSlotMuscle = Math.max(10, Math.round(fishPlanTargets.barfBreakdownGrams.muscleMeat / 2));
    const day2MuscleGrams = day2Evening.items.reduce((s, i) => s + i.grams, 0);
    // Muscle should be allocated near full slotMuscle (within stepGrams=5), NOT shrunk by 35%
    expect(day2MuscleGrams).toBeGreaterThanOrEqual(expectedSlotMuscle - 5);
  });
});
