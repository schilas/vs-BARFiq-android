// We verify deterministic daily meal-split presets, macro-category validation, PREY 0% plant rules,
// and end-to-end mealPlanner slot distribution.
import { describe, expect, it } from 'vitest';
import { SEED_INGREDIENTS_BY_ID } from '../../src/data/catalogSeed';
import { calculateDogNutritionalNeeds } from '../../src/domain/dogNeeds';
import { generateWeeklyPlan } from '../../src/domain/mealPlanner';
import {
  buildMealRoutinePreset,
  getVisibleSlotCategories,
  stripDisallowedSlotCategories,
  validateMealSlotRoutines,
} from '../../src/domain/mealRoutine';
import type { Dog, StockLot } from '../../src/types/domain';

function makeDog(overrides: Partial<Dog> = {}): Dog {
  return {
    id: 'dog-split-1',
    householdId: 'hh-1',
    name: 'Baryk',
    breedId: 'breed-border-collie',
    sex: 'MALE',
    birthDate: '2022-06-01',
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
    dietStyle: 'BARF_CLASSIC',
    monoproteinSource: null,
    mealSlotRoutines: [],
    isActive: true,
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
    version: 1,
    syncStatus: 'SYNCED',
    ...overrides,
  };
}

function makeStockLots(): StockLot[] {
  const base = {
    householdId: 'hh-1',
    storageLocationId: 'loc-1',
    locationType: 'FREEZER' as const,
    refKind: 'INGREDIENT' as const,
    initialGrams: 5000,
    remainingGrams: 5000,
    initialPortions: 10,
    remainingPortions: 10,
    preparedAt: '2026-12-01T00:00:00Z',
    expiresAt: '2027-06-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
    version: 1,
    syncStatus: 'SYNCED' as const,
  };
  return [
    { ...base, id: 'lot-beef', refId: 'ing-beef-chuck', label: 'Hovězí svalovina', batchCode: 'B1' },
    { ...base, id: 'lot-bones', refId: 'ing-lamb-ribs', label: 'Jehněčí žebra', batchCode: 'B2' },
    { ...base, id: 'lot-liver', refId: 'ing-beef-liver', label: 'Hovězí játra', batchCode: 'B3' },
    { ...base, id: 'lot-kidney', refId: 'ing-beef-kidney', label: 'Hovězí ledviny', batchCode: 'B4' },
    { ...base, id: 'lot-pumpkin', refId: 'ing-pumpkin', label: 'Dýně', batchCode: 'B5' },
  ];
}

describe('Daily portion splitting presets, validation, and planner allocation', () => {
  it('validates all 4 built-in presets for BARF_CLASSIC and PREY_80_10_10', () => {
    const presets = [
      'ONCE_DAILY',
      'TWICE_BONES_SIDES_MORNING',
      'TWICE_BONES_OFFAL_MORNING',
      'THREE_TIMES_BALANCED',
    ] as const;

    for (const preset of presets) {
      const classicSlots = buildMealRoutinePreset(preset, 'BARF_CLASSIC', 'en');
      expect(validateMealSlotRoutines(classicSlots, 'BARF_CLASSIC').valid).toBe(true);

      const preySlots = buildMealRoutinePreset(preset, 'PREY_80_10_10', 'en');
      expect(validateMealSlotRoutines(preySlots, 'PREY_80_10_10').valid).toBe(true);
      for (const slot of preySlots) {
        expect(slot.allowedCategories).not.toContain('VEGETABLE');
        expect(slot.allowedCategories).not.toContain('FRUIT');
        expect(slot.allowedCategories).not.toContain('DAIRY_FERMENTED');
      }
    }

    expect(getVisibleSlotCategories('PREY_80_10_10')).not.toContain('VEGETABLE');
    expect(getVisibleSlotCategories('BARF_CLASSIC')).toContain('VEGETABLE');
  });

  it('rejects incomplete custom routines missing active macro categories', () => {
    const incomplete = [
      { slotNumber: 1, name: 'Morning', allowedCategories: ['MUSCLE_MEAT' as const] },
    ];
    const check = validateMealSlotRoutines(incomplete, 'BARF_CLASSIC');
    expect(check.valid).toBe(false);
    expect(check.missingCategories).toEqual(
      expect.arrayContaining(['RAW_MEATY_BONE', 'LIVER', 'SECRETING_ORGAN', 'PLANT']),
    );

    const preyStripped = stripDisallowedSlotCategories(
      [
        {
          slotNumber: 1,
          name: 'All',
          allowedCategories: ['MUSCLE_MEAT', 'RAW_MEATY_BONE', 'LIVER', 'SECRETING_ORGAN', 'VEGETABLE'],
        },
      ],
      'PREY_80_10_10',
    );
    expect(preyStripped[0].allowedCategories).not.toContain('VEGETABLE');
    expect(validateMealSlotRoutines(preyStripped, 'PREY_80_10_10').valid).toBe(true);
  });

  it('allocates 1x/day into 1 slot and 2x/day Bones+Sides morning / Meat+Offal afternoon strictly by slot categories', () => {
    const stockLots = makeStockLots();
    const ctx = {
      ingredientsById: SEED_INGREDIENTS_BY_ID,
      catalogItemsById: {},
      compositionVersionsById: {},
      recipeVersionsById: {},
      stockLotsById: Object.fromEntries(stockLots.map((l) => [l.id, l])),
    };

    // 1. 1x/day puts everything in a single daily slot
    const onceDog = makeDog({
      mealsPerDay: 1,
      mealSlotRoutines: buildMealRoutinePreset('ONCE_DAILY', 'BARF_CLASSIC', 'en'),
    });
    const onceResult = generateWeeklyPlan({
      dog: onceDog,
      targets: calculateDogNutritionalNeeds(onceDog, '2026-12-23'),
      restrictions: [],
      stockLots,
      ctx,
      startDate: '2026-12-23',
      days: 1,
      planId: 'plan-once',
    });
    expect(onceResult.meals).toHaveLength(1);
    expect(onceResult.meals[0].slotName).toBe('Daily meal (1x/day)');
    expect(onceResult.meals[0].items.map((i) => i.refId)).toEqual(
      expect.arrayContaining(['lot-beef', 'lot-bones', 'lot-liver', 'lot-kidney', 'lot-pumpkin']),
    );

    // 2. 2x/day Bones+Sides morning / Muscle+Offal afternoon
    const splitDog = makeDog({
      mealsPerDay: 2,
      mealSlotRoutines: buildMealRoutinePreset('TWICE_BONES_SIDES_MORNING', 'BARF_CLASSIC', 'en'),
    });
    const splitResult = generateWeeklyPlan({
      dog: splitDog,
      targets: calculateDogNutritionalNeeds(splitDog, '2026-12-23'),
      restrictions: [],
      stockLots,
      ctx,
      startDate: '2026-12-23',
      days: 1,
      planId: 'plan-split',
    });
    expect(splitResult.meals).toHaveLength(2);
    const morningIds = splitResult.meals[0].items.map((i) => i.refId);
    const afternoonIds = splitResult.meals[1].items.map((i) => i.refId);

    expect(splitResult.meals[0].slotName).toBe('Morning: Bones & Sides');
    expect(morningIds).toEqual(expect.arrayContaining(['lot-bones', 'lot-pumpkin']));
    expect(morningIds).not.toContain('lot-beef');
    expect(morningIds).not.toContain('lot-liver');

    expect(splitResult.meals[1].slotName).toBe('Afternoon: Muscle & Offal');
    expect(afternoonIds).toEqual(expect.arrayContaining(['lot-beef', 'lot-liver', 'lot-kidney']));
    expect(afternoonIds).not.toContain('lot-bones');
    expect(afternoonIds).not.toContain('lot-pumpkin');

    // 3. PREY_80_10_10 schedules zero plant items even when pumpkin is stocked
    const preyDog = makeDog({
      dietStyle: 'PREY_80_10_10',
      mealsPerDay: 2,
      mealSlotRoutines: buildMealRoutinePreset('TWICE_BONES_SIDES_MORNING', 'PREY_80_10_10', 'en'),
    });
    const preyResult = generateWeeklyPlan({
      dog: preyDog,
      targets: calculateDogNutritionalNeeds(preyDog, '2026-12-23'),
      restrictions: [],
      stockLots,
      ctx,
      startDate: '2026-12-23',
      days: 1,
      planId: 'plan-prey',
    });
    const allPreyLotIds = preyResult.meals.flatMap((m) => m.items.map((i) => i.refId));
    expect(allPreyLotIds).not.toContain('lot-pumpkin');
    expect(allPreyLotIds).toEqual(expect.arrayContaining(['lot-bones', 'lot-beef', 'lot-liver']));
  });
});
