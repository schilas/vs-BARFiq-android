// We verify Layer 1 micronutrient math (preserving unknown instead of zero) and Layer 2 functional tracking.
import { describe, expect, it } from 'vitest';
import {
  SEED_CATALOG_ITEMS,
  SEED_COMPOSITION_VERSIONS,
  SEED_INGREDIENTS,
} from '../../src/data/catalogSeed';
import { calculateDogNutritionalNeeds } from '../../src/domain/dogNeeds';
import { evaluateFunctionalCoverage } from '../../src/domain/functionalTracker';
import {
  aggregateMealNutrients,
  evaluatePeriodNutritionBalance,
  evaluateRollingWindowNutrition,
} from '../../src/domain/nutritionEngine';
import type { Dog, FeedingSnapshot } from '../../src/types/domain';

const ingredientsById = Object.fromEntries(SEED_INGREDIENTS.map((i) => [i.id, i]));
const catalogItemsById = Object.fromEntries(SEED_CATALOG_ITEMS.map((c) => [c.id, c]));
const compositionVersionsById = Object.fromEntries(
  SEED_COMPOSITION_VERSIONS.map((v) => [v.id, v]),
);

const sampleDog: Dog = {
  id: 'dog-1',
  householdId: 'hh-1',
  name: 'Luna',
  breedId: 'breed-border-collie',
  sex: 'FEMALE',
  birthDate: '2023-06-01',
  isNeutered: true,
  photoDataUrl: null,
  photoStoragePath: null,
  currentWeightKg: 18,
  targetWeightKg: 18,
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

describe('Layer 1 quantitative nutritionEngine (unknown !== 0)', () => {
  it('keeps missing nutrient readings as completely unknown instead of turning them into zero', () => {
    // Venison has null iodine and null vitamin D in USDA data.
    const summary = aggregateMealNutrients(
      [{ refKind: 'INGREDIENT', refId: 'ing-venison-muscle', grams: 200 }],
      {
        ingredientsById,
        catalogItemsById,
        compositionVersionsById,
        recipeVersionsById: {},
        stockLotsById: {},
      },
    );

    expect(summary.nutrients.protein_g.knownTotal).toBeCloseTo(45.8, 1);
    expect(summary.nutrients.protein_g.isCompletelyUnknown).toBe(false);

    // Iodine and Vitamin D are null on venison -> MUST be marked completely unknown, NOT 0!
    expect(summary.nutrients.i_mcg.isCompletelyUnknown).toBe(true);
    expect(summary.nutrients.i_mcg.hasUnknownSources).toBe(true);
    expect(summary.nutrients.vit_d_iu.isCompletelyUnknown).toBe(true);

    // Vitamin A is explicitly 0 on venison -> known zero, NOT unknown!
    expect(summary.nutrients.vit_a_iu.isCompletelyUnknown).toBe(false);
    expect(summary.nutrients.vit_a_iu.knownTotal).toBe(0);
  });

  it('tracks partial unknown contributors alongside known sums and computes Ca:P balance', () => {
    const summary = aggregateMealNutrients(
      [
        { refKind: 'INGREDIENT', refId: 'ing-venison-muscle', grams: 200 }, // i_mcg is null
        { refKind: 'INGREDIENT', refId: 'ing-sardines-whole', grams: 100 }, // i_mcg is 36
        { refKind: 'INGREDIENT', refId: 'ing-lamb-ribs', grams: 80 }, // high Ca
      ],
      {
        ingredientsById,
        catalogItemsById,
        compositionVersionsById,
        recipeVersionsById: {},
        stockLotsById: {},
      },
    );

    expect(summary.nutrients.i_mcg.isCompletelyUnknown).toBe(false);
    expect(summary.nutrients.i_mcg.hasUnknownSources).toBe(true);
    expect(summary.nutrients.i_mcg.knownTotal).toBeCloseTo(37.6, 1);
    expect(summary.nutrients.i_mcg.unknownContributorCount).toBe(1);
    expect(summary.caToPRatio).not.toBeNull();
    expect(summary.caToPRatio!).toBeGreaterThan(1.0);

    const targets = calculateDogNutritionalNeeds(sampleDog, '2026-12-02');
    const balance = evaluatePeriodNutritionBalance([summary], targets, 1);
    expect(balance.caToPRatioStatus).toBe('OPTIMAL');
    expect(balance.nutrients.ca_g.status).not.toBe('UNKNOWN');
  });

  it('tracks extended vitamins, ash, taurine, and preserves null (unknown) on unmeasured staples and imported mixes', () => {
    const ctx = {
      ingredientsById,
      catalogItemsById,
      compositionVersionsById,
      recipeVersionsById: {},
      stockLotsById: {},
    };

    // Pork heart has verified USDA B3, B5, B9, C, ash, and taurine readings.
    const heartSummary = aggregateMealNutrients(
      [{ refKind: 'INGREDIENT', refId: 'ing-pork-heart', grams: 100 }],
      ctx,
    );
    expect(heartSummary.nutrients.ash_g.knownTotal).toBeCloseTo(1.0, 1);
    expect(heartSummary.nutrients.vit_b3_mg.knownTotal).toBeCloseTo(6.76, 2);
    expect(heartSummary.nutrients.vit_b5_mg.knownTotal).toBeCloseTo(2.52, 2);
    expect(heartSummary.nutrients.vit_b9_mcg.knownTotal).toBeCloseTo(4, 1);
    expect(heartSummary.nutrients.vit_c_mg.knownTotal).toBeCloseTo(5.3, 1);
    expect(heartSummary.nutrients.taurine_mg.knownTotal).toBeCloseTo(200, 1);
    // Vitamin D is not published for pork heart -> MUST remain completely unknown!
    expect(heartSummary.nutrients.vit_d_iu.isCompletelyUnknown).toBe(true);

    // Imported commercial mix without manufacturer lab specs MUST keep all nutrients unknown (never 0).
    const mixSummary = aggregateMealNutrients(
      [{ refKind: 'CATALOG_ITEM', refId: 'cat-imp-paex-kuh-komplet', grams: 200 }],
      ctx,
    );
    expect(mixSummary.nutrients.energy_kcal.isCompletelyUnknown).toBe(true);
    expect(mixSummary.nutrients.ca_g.isCompletelyUnknown).toBe(true);
    expect(mixSummary.nutrients.protein_g.isCompletelyUnknown).toBe(true);
  });

  it('tracks exact EPA and DHA Omega-3 breakdown separately from plant ALA across rolling multi-day windows', () => {
    const ctx = {
      ingredientsById,
      catalogItemsById,
      compositionVersionsById,
      recipeVersionsById: {},
      stockLotsById: {},
    };

    // Atlantic salmon delivers rich marine EPA and DHA, while flaxseed delivers plant ALA (0 EPA, 0 DHA).
    const salmonSummary = aggregateMealNutrients(
      [{ refKind: 'INGREDIENT', refId: 'ing-atlantic-salmon', grams: 100 }],
      ctx,
    );
    expect(salmonSummary.nutrients.epa_mg.isCompletelyUnknown).toBe(false);
    expect(salmonSummary.nutrients.dha_mg.isCompletelyUnknown).toBe(false);
    expect(salmonSummary.nutrients.epa_mg.knownTotal).toBeGreaterThan(600);
    expect(salmonSummary.nutrients.dha_mg.knownTotal).toBeGreaterThan(900);
    expect(salmonSummary.omega3Breakdown.epaMg).toBeCloseTo(salmonSummary.nutrients.epa_mg.knownTotal, 2);
    expect(salmonSummary.omega3Breakdown.dhaMg).toBeCloseTo(salmonSummary.nutrients.dha_mg.knownTotal, 2);
    expect(salmonSummary.omega3Breakdown.epaPlusDhaMg).toBeCloseTo(
      salmonSummary.nutrients.epa_mg.knownTotal + salmonSummary.nutrients.dha_mg.knownTotal,
      2,
    );
    expect(salmonSummary.omega3Breakdown.epaToDhaRatio).toBeGreaterThan(0);

    const flaxSummary = aggregateMealNutrients(
      [{ refKind: 'INGREDIENT', refId: 'ing-flaxseed', grams: 10 }],
      ctx,
    );
    expect(flaxSummary.nutrients.omega_3_mg.knownTotal).toBeGreaterThan(2000);
    expect(flaxSummary.nutrients.epa_mg.knownTotal).toBe(0);
    expect(flaxSummary.nutrients.dha_mg.knownTotal).toBe(0);

    // Rolling multi-day window evaluation filters out meals outside the window and summarizes Ca:P + EPA/DHA.
    const targets = calculateDogNutritionalNeeds(sampleDog, '2026-12-07');
    const rolling = evaluateRollingWindowNutrition(
      [
        {
          capturedAt: '2026-11-01T08:00:00Z', // Outside 14-day window
          summary: salmonSummary,
        },
        {
          capturedAt: '2026-12-05T08:00:00Z', // Inside 14-day window
          summary: aggregateMealNutrients(
            [
              { refKind: 'INGREDIENT', refId: 'ing-beef-chuck', grams: 250 },
              { refKind: 'INGREDIENT', refId: 'ing-lamb-ribs', grams: 90 },
              { refKind: 'INGREDIENT', refId: 'ing-atlantic-salmon', grams: 100 },
            ],
            ctx,
          ),
        },
        {
          capturedAt: '2026-12-06T08:00:00Z', // Inside 14-day window
          summary: aggregateMealNutrients(
            [
              { refKind: 'INGREDIENT', refId: 'ing-beef-chuck', grams: 250 },
              { refKind: 'INGREDIENT', refId: 'ing-lamb-ribs', grams: 90 },
            ],
            ctx,
          ),
        },
      ],
      targets,
      14,
      '2026-12-07T12:00:00Z',
    );

    expect(rolling.windowDays).toBe(14);
    expect(rolling.mealsInWindowCount).toBe(2);
    expect(rolling.balance.caToPRatio).not.toBeNull();
    expect(rolling.balance.omega3Breakdown.epaDailyMg).not.toBeNull();
    expect(rolling.balance.omega3Breakdown.dhaDailyMg).not.toBeNull();
    expect(rolling.balance.omega3Breakdown.epaPlusDhaDailyMg).toBeCloseTo(
      (rolling.balance.omega3Breakdown.epaDailyMg ?? 0) +
        (rolling.balance.omega3Breakdown.dhaDailyMg ?? 0),
      1,
    );
  });
});

describe('Layer 2 functionalTracker', () => {
  it('detects missing functional groups over a 7-day rolling window', () => {
    const snapshots: FeedingSnapshot[] = [
      {
        id: 'snap-1',
        feedingEventId: 'fe-1',
        householdId: 'hh-1',
        dogId: 'dog-1',
        dogProfileVersionId: null,
        engineVersion: '2.0.0',
        totalGrams: 300,
        eligibilityStatusAtFeeding: 'SUITABLE',
        nutrientsKnownTotal: {} as FeedingSnapshot['nutrientsKnownTotal'],
        nutrientsUnknownKeys: [],
        nutrientsCompletelyUnknownKeys: [],
        functionalTagsPresent: ['OMEGA_MARINE', 'JOINT_COLLAGEN'],
        frozenItems: [],
        capturedAt: '2026-12-01T08:00:00Z',
        syncStatus: 'SYNCED',
      },
    ];

    const report = evaluateFunctionalCoverage(snapshots, 7, '2026-12-02T12:00:00Z');
    const omega = report.groups.find((g) => g.tag === 'OMEGA_MARINE')!;
    const antioxidants = report.groups.find((g) => g.tag === 'ANTIOXIDANTS')!;
    const probiotics = report.groups.find((g) => g.tag === 'PROBIOTICS')!;

    expect(omega.servingsInWindow).toBe(1);
    expect(antioxidants.servingsInWindow).toBe(0);
    expect(antioxidants.isMissingAlert).toBe(true);
    expect(probiotics.isMissingAlert).toBe(true);
    expect(report.missingTags).toContain('ANTIOXIDANTS');
    expect(report.missingTags).toContain('PROBIOTICS');
  });
});
