// We verify that recently fed ingredients and protein families receive deterministic decay penalties over 1-5 days.
import { describe, expect, it } from 'vitest';
import {
  SEED_CATALOG_ITEMS,
  SEED_COMPOSITION_VERSIONS,
  SEED_INGREDIENTS,
} from '../../src/data/catalogSeed';
import { calculateDogNutritionalNeeds } from '../../src/domain/dogNeeds';
import type { EligibilityCatalogContext } from '../../src/domain/eligibilityEngine';
import { generateWeeklyPlan } from '../../src/domain/mealPlanner';
import {
  buildRotationPenalties,
  rankCandidatesByRotation,
  scoreIngredientRotationPenalty,
} from '../../src/domain/rotationEngine';
import type { Dog, FeedingSnapshot, StockLot } from '../../src/types/domain';

const ctx: EligibilityCatalogContext = {
  ingredientsById: Object.fromEntries(SEED_INGREDIENTS.map((i) => [i.id, i])),
  catalogItemsById: Object.fromEntries(SEED_CATALOG_ITEMS.map((c) => [c.id, c])),
  compositionVersionsById: Object.fromEntries(SEED_COMPOSITION_VERSIONS.map((v) => [v.id, v])),
  recipeVersionsById: {},
  stockLotsById: {},
};

function makeSnapshot(id: string, capturedAt: string, refId: string, grams: number): FeedingSnapshot {
  return {
    id,
    feedingEventId: `fe-${id}`,
    householdId: 'hh-1',
    dogId: 'dog-1',
    dogProfileVersionId: null,
    engineVersion: '2.0.0',
    totalGrams: grams,
    eligibilityStatusAtFeeding: 'SUITABLE',
    nutrientsKnownTotal: {} as FeedingSnapshot['nutrientsKnownTotal'],
    nutrientsUnknownKeys: [],
    nutrientsCompletelyUnknownKeys: [],
    functionalTagsPresent: [],
    frozenItems: [
      {
        refKind: 'INGREDIENT',
        refId,
        label: refId,
        grams,
        stockLotId: null,
      },
    ],
    capturedAt,
    syncStatus: 'SYNCED',
  };
}

const sampleDog: Dog = {
  id: 'dog-1',
  householdId: 'hh-1',
  name: 'Argo',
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
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
  version: 1,
  syncStatus: 'SYNCED',
};

describe('rotationEngine deterministic 1-5 day variety penalties', () => {
  it('applies strictly decreasing deterministic penalties for 1-5 day recency and zero beyond 5 days', () => {
    const snapshots = [
      makeSnapshot('s1', '2026-12-06T08:00:00Z', 'ing-beef-chuck', 250), // 1 day ago
      makeSnapshot('s2', '2026-12-04T08:00:00Z', 'ing-lamb-shoulder', 250), // 3 days ago
      makeSnapshot('s3', '2026-12-02T08:00:00Z', 'ing-duck-breast', 250), // 5 days ago
      makeSnapshot('s4', '2026-11-30T08:00:00Z', 'ing-rabbit-muscle', 250), // 7 days ago (expired penalty)
    ];

    const table = buildRotationPenalties(snapshots, [], '2026-12-07', ctx);

    const beefPenalty = scoreIngredientRotationPenalty(ctx.ingredientsById['ing-beef-chuck'], table);
    const beefHeartPenalty = scoreIngredientRotationPenalty(
      ctx.ingredientsById['ing-beef-heart'],
      table,
    );
    const lambPenalty = scoreIngredientRotationPenalty(
      ctx.ingredientsById['ing-lamb-shoulder'],
      table,
    );
    const duckPenalty = scoreIngredientRotationPenalty(ctx.ingredientsById['ing-duck-breast'], table);
    const rabbitPenalty = scoreIngredientRotationPenalty(
      ctx.ingredientsById['ing-rabbit-muscle'],
      table,
    );

    // 1d ago > 3d ago > 5d ago > 7d ago (= 0)
    expect(beefPenalty).toBeGreaterThan(lambPenalty);
    expect(lambPenalty).toBeGreaterThan(duckPenalty);
    expect(duckPenalty).toBeGreaterThan(0);
    expect(rabbitPenalty).toBe(0);

    // Another beef cut (beef heart) also inherits the BEEF protein family penalty, though smaller than exact beef chuck.
    expect(beefHeartPenalty).toBeGreaterThan(0);
    expect(beefPenalty).toBeGreaterThan(beefHeartPenalty);

    const ranked = rankCandidatesByRotation(
      [
        ctx.ingredientsById['ing-beef-chuck'],
        ctx.ingredientsById['ing-lamb-shoulder'],
        ctx.ingredientsById['ing-rabbit-muscle'],
      ],
      table,
    );
    expect(ranked[0].id).toBe('ing-rabbit-muscle');
    expect(ranked[ranked.length - 1].id).toBe('ing-beef-chuck');
  });

  it('forces the weekly meal planner to avoid proteins fed yesterday and rotate across multiple stocked proteins', () => {
    const stockedProteins: StockLot[] = [
      'ing-beef-chuck',
      'ing-lamb-shoulder',
      'ing-duck-breast',
      'ing-rabbit-muscle',
    ].map((refId, idx) => ({
      id: `lot-rot-${idx}`,
      householdId: sampleDog.householdId,
      storageLocationId: 'loc-freezer',
      locationType: 'FREEZER',
      refKind: 'INGREDIENT',
      refId,
      label: `Stock ${refId}`,
      batchCode: `ROT-${idx}`,
      initialGrams: 2000,
      remainingGrams: 2000,
      initialPortions: 8,
      remainingPortions: 8,
      preparedAt: '2026-12-01T00:00:00Z',
      expiresAt: '2027-02-01T00:00:00Z',
      updatedAt: '2026-12-01T00:00:00Z',
      version: 1,
      syncStatus: 'SYNCED',
    }));
    const rotCtx: EligibilityCatalogContext = {
      ...ctx,
      stockLotsById: Object.fromEntries(stockedProteins.map((l) => [l.id, l])),
    };

    const recentSnapshots = [
      makeSnapshot('s-yest', '2026-12-06T18:00:00Z', 'ing-beef-chuck', 300),
      makeSnapshot('s-2d', '2026-12-05T18:00:00Z', 'ing-beef-heart', 300),
    ];
    const targets = calculateDogNutritionalNeeds(sampleDog, '2026-12-07');
    const result = generateWeeklyPlan({
      dog: sampleDog,
      targets,
      restrictions: [],
      stockLots: stockedProteins,
      recentSnapshots,
      ctx: rotCtx,
      startDate: '2026-12-07',
      days: 5,
      planId: 'plan-rot',
    });

    const resolveIng = (refId: string) => {
      const lot = rotCtx.stockLotsById[refId];
      return lot ? rotCtx.ingredientsById[lot.refId] : rotCtx.ingredientsById[refId];
    };

    // Day 1 morning muscle meat MUST NOT repeat BEEF when fresh safe stocked alternatives exist!
    const day1MuscleItems = result.meals
      .filter((m) => m.plannedDate === '2026-12-07')
      .flatMap((m) => m.items)
      .map((i) => resolveIng(i.refId))
      .filter((ing) => ing && ing.category === 'MUSCLE_MEAT');

    expect(day1MuscleItems.length).toBeGreaterThan(0);
    for (const ing of day1MuscleItems) {
      expect(ing.allergenGroups).not.toContain('BEEF');
    }

    // Across 5 planned days, multiple distinct stocked animal protein families must appear.
    const muscleProteins = new Set(
      result.meals
        .flatMap((m) => m.items)
        .map((i) => resolveIng(i.refId))
        .filter((ing) => ing && ing.category === 'MUSCLE_MEAT')
        .flatMap((ing) => ing.allergenGroups),
    );
    expect(muscleProteins.size).toBeGreaterThanOrEqual(3);
  });
});
