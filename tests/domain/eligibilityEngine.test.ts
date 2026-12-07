// We verify that allergies, intolerances, and incomplete labels are caught recursively through mixes, recipes, and batches.
import { describe, expect, it } from 'vitest';
import {
  SEED_CATALOG_ITEMS,
  SEED_COMPOSITION_VERSIONS,
  SEED_INGREDIENTS,
} from '../../src/data/catalogSeed';
import {
  checkEligibility,
  evaluateCommunityRecipeSafety,
  evaluatePlansAfterRestrictionChange,
  type EligibilityCatalogContext,
} from '../../src/domain/eligibilityEngine';
import type {
  DogRestriction,
  MealPlan,
  PlannedMeal,
  RecipeVersion,
  StockLot,
} from '../../src/types/domain';

function buildContext(extra?: Partial<EligibilityCatalogContext>): EligibilityCatalogContext {
  return {
    ingredientsById: Object.fromEntries(SEED_INGREDIENTS.map((i) => [i.id, i])),
    catalogItemsById: Object.fromEntries(SEED_CATALOG_ITEMS.map((c) => [c.id, c])),
    compositionVersionsById: Object.fromEntries(SEED_COMPOSITION_VERSIONS.map((v) => [v.id, v])),
    recipeVersionsById: {},
    stockLotsById: {},
    ...extra,
  };
}

function makeRestriction(overrides: Partial<DogRestriction>): DogRestriction {
  return {
    id: 'rest-1',
    dogId: 'dog-1',
    householdId: 'hh-1',
    restrictionType: 'CONFIRMED_ALLERGY',
    targetKind: 'ALLERGEN_GROUP',
    ingredientId: null,
    allergenGroup: 'POULTRY',
    notes: '',
    createdAt: '2026-12-02T00:00:00Z',
    updatedAt: '2026-12-02T00:00:00Z',
    syncStatus: 'SYNCED',
    ...overrides,
  };
}

describe('eligibilityEngine recursive safety constraints', () => {
  it('blocks direct allergen groups across ingredients, commercial mixes, nested recipes, and freezer batches', () => {
    const subRecipe: RecipeVersion = {
      id: 'rv-sub',
      recipeId: 'rec-sub',
      versionNumber: 1,
      lines: [{ id: 'l1', refKind: 'CATALOG_ITEM', refId: 'cat-poultry-blend-pending', grams: 200 }],
      rawTotalGrams: 200,
      yieldGrams: 200,
      defaultPortions: 1,
      notes: '',
      createdAt: '2026-12-02T00:00:00Z',
      syncStatus: 'SYNCED',
    };
    const parentRecipe: RecipeVersion = {
      id: 'rv-parent',
      recipeId: 'rec-parent',
      versionNumber: 1,
      lines: [
        { id: 'l2', refKind: 'INGREDIENT', refId: 'ing-beef-chuck', grams: 300 },
        { id: 'l3', refKind: 'RECIPE_VERSION', refId: 'rv-sub', grams: 100 },
      ],
      rawTotalGrams: 400,
      yieldGrams: 400,
      defaultPortions: 2,
      notes: '',
      createdAt: '2026-12-02T00:00:00Z',
      syncStatus: 'SYNCED',
    };
    const batchLot: StockLot = {
      id: 'lot-1',
      householdId: 'hh-1',
      storageLocationId: 'loc-freezer',
      locationType: 'FREEZER',
      refKind: 'RECIPE_VERSION',
      refId: 'rv-parent',
      label: 'Weekend Batch #1',
      batchCode: 'B-001',
      initialGrams: 400,
      remainingGrams: 400,
      initialPortions: 2,
      remainingPortions: 2,
      preparedAt: '2026-12-01T00:00:00Z',
      expiresAt: '2027-02-01T00:00:00Z',
      updatedAt: '2026-12-01T00:00:00Z',
      version: 1,
      syncStatus: 'SYNCED',
    };

    const ctx = buildContext({
      recipeVersionsById: { 'rv-sub': subRecipe, 'rv-parent': parentRecipe },
      stockLotsById: { 'lot-1': batchLot },
    });

    const poultryBan = [makeRestriction({ allergenGroup: 'POULTRY' })];
    const result = checkEligibility('STOCK_LOT', 'lot-1', poultryBan, ctx);

    expect(result.status).toBe('FORBIDDEN');
    expect(result.canAutoPlan).toBe(false);
    expect(result.requiresWarningOnManualLog).toBe(true);
    expect(result.conflicts.length).toBeGreaterThan(0);
    expect(result.conflicts[0].tracePath.length).toBeGreaterThanOrEqual(3);
  });

  it('marks incomplete or generic animal-derivative labels as CANNOT_VERIFY and excludes them from auto-plans', () => {
    const ctx = buildContext();
    // Even with zero dog allergies, an incomplete product must never enter auto-plans (DoD #3).
    const resNoAllergy = checkEligibility(
      'CATALOG_ITEM',
      'cat-incomplete-derivatives-can',
      [],
      ctx,
    );
    expect(resNoAllergy.status).toBe('CANNOT_VERIFY');
    expect(resNoAllergy.canAutoPlan).toBe(false);
    expect(resNoAllergy.requiresWarningOnManualLog).toBe(true);
  });

  it('returns PREFERENCE_ONLY for soft dislikes and SUITABLE when clean', () => {
    const ctx = buildContext();
    const softBan = [
      makeRestriction({
        restrictionType: 'PREFERENCE',
        targetKind: 'INGREDIENT',
        ingredientId: 'ing-beef-chuck',
        allergenGroup: null,
      }),
    ];

    const prefResult = checkEligibility('INGREDIENT', 'ing-beef-chuck', softBan, ctx);
    expect(prefResult.status).toBe('PREFERENCE_ONLY');
    expect(prefResult.canAutoPlan).toBe(true);

    const cleanResult = checkEligibility('INGREDIENT', 'ing-lamb-shoulder', softBan, ctx);
    expect(cleanResult.status).toBe('SUITABLE');
    expect(cleanResult.canAutoPlan).toBe(true);
  });

  it('flags conflicting future meal plans as NEEDS_REVIEW without touching past meals (DoD #4)', () => {
    const ctx = buildContext();
    const plans: MealPlan[] = [
      {
        id: 'plan-future',
        householdId: 'hh-1',
        dogId: 'dog-1',
        title: 'Next Week',
        startDate: '2026-12-03',
        endDate: '2026-12-09',
        mode: 'AUTO_GENERATE',
        status: 'ACTIVE',
        reviewReason: null,
        createdAt: '2026-12-01T00:00:00Z',
        updatedAt: '2026-12-01T00:00:00Z',
        version: 1,
        syncStatus: 'SYNCED',
      },
    ];
    const meals: PlannedMeal[] = [
      {
        id: 'pm-past',
        mealPlanId: 'plan-future',
        dogId: 'dog-1',
        plannedDate: '2026-12-01',
        mealSlot: 1,
        items: [
          {
            id: 'pmi-1',
            refKind: 'INGREDIENT',
            refId: 'ing-chicken-breast',
            label: 'Chicken breast',
            grams: 200,
            eligibilityAtPlanTime: 'SUITABLE',
          },
        ],
        needsReview: false,
        reviewReason: null,
      },
      {
        id: 'pm-future',
        mealPlanId: 'plan-future',
        dogId: 'dog-1',
        plannedDate: '2026-12-04',
        mealSlot: 1,
        items: [
          {
            id: 'pmi-2',
            refKind: 'INGREDIENT',
            refId: 'ing-chicken-breast',
            label: 'Chicken breast',
            grams: 200,
            eligibilityAtPlanTime: 'SUITABLE',
          },
        ],
        needsReview: false,
        reviewReason: null,
      },
    ];

    const newAllergies = [makeRestriction({ allergenGroup: 'CHICKEN' })];
    const evaluation = evaluatePlansAfterRestrictionChange(
      plans,
      meals,
      newAllergies,
      ctx,
      '2026-12-02',
    );

    expect(evaluation.flaggedPlanIds).toEqual(['plan-future']);
    expect(evaluation.flaggedMealIds).toEqual(['pm-future']);
    expect(evaluation.flaggedMealIds).not.toContain('pm-past');
  });

  it('flags incomplete imported mixes as CANNOT_VERIFY while still blocking disclosed allergens as FORBIDDEN', () => {
    const ctx = buildContext();

    // Unspecified species & incomplete mixes must be CANNOT_VERIFY even with zero dog restrictions.
    for (const id of [
      'cat-imp-droby-a-orez-special',
      'cat-imp-hotovka-zverinovy-mix',
      'cat-imp-zverina-complete-barf-suseny',
      'cat-imp-paex-fertig-barf',
    ]) {
      const verdict = checkEligibility('CATALOG_ITEM', id, [], ctx);
      expect(verdict.status, `${id} must be CANNOT_VERIFY`).toBe('CANNOT_VERIFY');
      expect(verdict.canAutoPlan).toBe(false);
    }

    // Disclosed species inside incomplete mixes must escalate to FORBIDDEN for allergic dogs.
    const poultryBan = [makeRestriction({ allergenGroup: 'POULTRY' })];
    expect(checkEligibility('CATALOG_ITEM', 'cat-imp-kralik-s-kurecim-mlet', poultryBan, ctx).status).toBe(
      'FORBIDDEN',
    );
    expect(checkEligibility('CATALOG_ITEM', 'cat-imp-hotovka-vepr-a-kure', poultryBan, ctx).status).toBe(
      'FORBIDDEN',
    );

    const grainBan = [makeRestriction({ allergenGroup: 'GRAINS' })];
    expect(checkEligibility('CATALOG_ITEM', 'cat-imp-zelenina-s-ryzi-mix', grainBan, ctx).status).toBe(
      'FORBIDDEN',
    );

    const ostrichBan = [makeRestriction({ allergenGroup: 'OSTRICH' })];
    expect(checkEligibility('INGREDIENT', 'ing-ostrich-muscle', ostrichBan, ctx).status).toBe('FORBIDDEN');

    // Explicitly 100%-disclosed mixes are SUITABLE when clean, and FORBIDDEN when allergen matches.
    expect(checkEligibility('CATALOG_ITEM', 'cat-imp-konzerva-hovezi-s-drstkami', poultryBan, ctx).status).toBe(
      'SUITABLE',
    );
    expect(checkEligibility('CATALOG_ITEM', 'cat-imp-kachna-cela-mleta', [], ctx).status).toBe('SUITABLE');
    expect(checkEligibility('CATALOG_ITEM', 'cat-imp-kachna-cela-mleta', poultryBan, ctx).status).toBe(
      'FORBIDDEN',
    );
  });

  it('hides and locks community recipes behind severe warnings when ingredients violate strict allergens, intolerances, or medical bans', () => {
    const chickenRecipe: RecipeVersion = {
      id: 'rv-comm-chicken',
      recipeId: 'rec-comm-chicken',
      versionNumber: 1,
      lines: [
        { id: 'l1', refKind: 'INGREDIENT', refId: 'ing-chicken-breast', grams: 500 },
        { id: 'l2', refKind: 'INGREDIENT', refId: 'ing-beef-liver', grams: 50 },
      ],
      rawTotalGrams: 550,
      yieldGrams: 550,
      defaultPortions: 2,
      notes: '',
      createdAt: '2026-12-01T00:00:00Z',
      syncStatus: 'SYNCED',
    };
    const lambRecipe: RecipeVersion = {
      id: 'rv-comm-lamb',
      recipeId: 'rec-comm-lamb',
      versionNumber: 1,
      lines: [{ id: 'l3', refKind: 'INGREDIENT', refId: 'ing-lamb-shoulder', grams: 500 }],
      rawTotalGrams: 500,
      yieldGrams: 500,
      defaultPortions: 2,
      notes: '',
      createdAt: '2026-12-01T00:00:00Z',
      syncStatus: 'SYNCED',
    };
    const ctx = buildContext({
      recipeVersionsById: {
        'rv-comm-chicken': chickenRecipe,
        'rv-comm-lamb': lambRecipe,
      },
    });
    const strictRestrictions = [
      makeRestriction({ restrictionType: 'VET_DIET_BAN', allergenGroup: 'POULTRY' }),
    ];

    const lockedGate = evaluateCommunityRecipeSafety('rv-comm-chicken', strictRestrictions, ctx);
    expect(lockedGate.isHiddenByDefault).toBe(true);
    expect(lockedGate.isLockedBehindWarning).toBe(true);
    expect(lockedGate.severityLevel).toBe('SEVERE_LOCK');
    expect(lockedGate.violatedConstraints.length).toBeGreaterThan(0);

    const safeGate = evaluateCommunityRecipeSafety('rv-comm-lamb', strictRestrictions, ctx);
    expect(safeGate.isHiddenByDefault).toBe(false);
    expect(safeGate.isLockedBehindWarning).toBe(false);
    expect(safeGate.severityLevel).toBe('SAFE');
    expect(safeGate.violatedConstraints).toHaveLength(0);
  });
});
