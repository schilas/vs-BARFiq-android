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
