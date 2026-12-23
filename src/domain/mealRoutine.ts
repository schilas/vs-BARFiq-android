// We provide deterministic daily meal-split presets and coverage checks so every active BARF food group has a home.
import type {
  DietStyle,
  IngredientCategory,
  LocaleCode,
  MealSlotRoutine,
} from '../types/domain';

export type MealRoutinePresetId =
  | 'ONCE_DAILY'
  | 'TWICE_BONES_SIDES_MORNING'
  | 'TWICE_BONES_OFFAL_MORNING'
  | 'THREE_TIMES_BALANCED';

export type RequiredMacroSlotGroup =
  | 'MUSCLE_MEAT'
  | 'RAW_MEATY_BONE'
  | 'LIVER'
  | 'SECRETING_ORGAN'
  | 'PLANT';

export interface MealRoutineValidationResult {
  valid: boolean;
  missingCategories: RequiredMacroSlotGroup[];
  emptyNameIndices: number[];
  emptyCategoryIndices: number[];
}

const PLANT_AND_DAIRY_CATEGORIES: IngredientCategory[] = [
  'VEGETABLE',
  'FRUIT',
  'DAIRY_FERMENTED',
];

const ALL_SLOT_CATEGORIES: IngredientCategory[] = [
  'MUSCLE_MEAT',
  'RAW_MEATY_BONE',
  'LIVER',
  'SECRETING_ORGAN',
  'OILY_FISH',
  'VEGETABLE',
  'FRUIT',
  'DAIRY_FERMENTED',
];

// We hide plant and dairy pills whenever PREY 80/10/10 is active so 0% plant stays obvious and effortless.
export function getVisibleSlotCategories(dietStyle: DietStyle): IngredientCategory[] {
  if (dietStyle === 'PREY_80_10_10') {
    return ALL_SLOT_CATEGORIES.filter((cat) => !PLANT_AND_DAIRY_CATEGORIES.includes(cat));
  }
  return ALL_SLOT_CATEGORIES;
}

// We remove plant and dairy categories from existing slots when an owner switches a dog to PREY 80/10/10.
export function stripDisallowedSlotCategories(
  slots: MealSlotRoutine[],
  dietStyle: DietStyle,
): MealSlotRoutine[] {
  if (dietStyle !== 'PREY_80_10_10') {
    return slots;
  }
  return slots.map((slot) => ({
    ...slot,
    allowedCategories: slot.allowedCategories.filter(
      (cat) => !PLANT_AND_DAIRY_CATEGORIES.includes(cat),
    ),
  }));
}

// We build ready-to-use 1x/day, 2x/day, and 3x/day meal routines tailored to the active diet style and language.
export function buildMealRoutinePreset(
  preset: MealRoutinePresetId,
  dietStyle: DietStyle,
  locale: LocaleCode,
): MealSlotRoutine[] {
  const isCs = locale === 'cs';
  const sideCategories: IngredientCategory[] =
    dietStyle === 'PREY_80_10_10' ? [] : ['VEGETABLE', 'FRUIT', 'DAIRY_FERMENTED'];

  if (preset === 'ONCE_DAILY') {
    return [
      {
        slotNumber: 1,
        name: isCs ? 'Denní porce (1x denně)' : 'Daily meal (1x/day)',
        allowedCategories: [
          'MUSCLE_MEAT',
          'RAW_MEATY_BONE',
          'LIVER',
          'SECRETING_ORGAN',
          'OILY_FISH',
          ...sideCategories,
        ],
      },
    ];
  }

  if (preset === 'TWICE_BONES_SIDES_MORNING') {
    return [
      {
        slotNumber: 1,
        name:
          dietStyle === 'PREY_80_10_10'
            ? isCs
              ? 'Ráno: Kosti'
              : 'Morning: Bones'
            : isCs
              ? 'Ráno: Kosti a přílohy'
              : 'Morning: Bones & Sides',
        allowedCategories: ['RAW_MEATY_BONE', ...sideCategories],
      },
      {
        slotNumber: 2,
        name: isCs ? 'Odpoledne: Maso a vnitřnosti' : 'Afternoon: Muscle & Offal',
        allowedCategories: ['MUSCLE_MEAT', 'OILY_FISH', 'LIVER', 'SECRETING_ORGAN'],
      },
    ];
  }

  if (preset === 'TWICE_BONES_OFFAL_MORNING') {
    return [
      {
        slotNumber: 1,
        name: isCs ? 'Ráno: Kosti a vnitřnosti' : 'Morning: Bones & Offal',
        allowedCategories: ['RAW_MEATY_BONE', 'LIVER', 'SECRETING_ORGAN'],
      },
      {
        slotNumber: 2,
        name:
          dietStyle === 'PREY_80_10_10'
            ? isCs
              ? 'Večer: Maso'
              : 'Evening: Muscle'
            : isCs
              ? 'Večer: Maso a přílohy'
              : 'Evening: Muscle & Sides',
        allowedCategories: ['MUSCLE_MEAT', 'OILY_FISH', ...sideCategories],
      },
    ];
  }

  // THREE_TIMES_BALANCED
  return [
    {
      slotNumber: 1,
      name: isCs ? 'Ráno: Maso a kosti' : 'Morning: Muscle & Bones',
      allowedCategories: ['MUSCLE_MEAT', 'RAW_MEATY_BONE'],
    },
    {
      slotNumber: 2,
      name: isCs ? 'Odpoledne: Maso a vnitřnosti' : 'Afternoon: Muscle & Offal',
      allowedCategories: ['MUSCLE_MEAT', 'LIVER', 'SECRETING_ORGAN'],
    },
    {
      slotNumber: 3,
      name:
        dietStyle === 'PREY_80_10_10'
          ? isCs
            ? 'Večer: Maso a ryby'
            : 'Evening: Muscle & Fish'
          : isCs
            ? 'Večer: Maso a přílohy'
            : 'Evening: Muscle & Sides',
      allowedCategories: ['MUSCLE_MEAT', 'OILY_FISH', ...sideCategories],
    },
  ];
}

// We check that every active macro group for the dog's diet appears in at least one daily feeding slot.
export function validateMealSlotRoutines(
  slots: MealSlotRoutine[],
  dietStyle: DietStyle,
  customMacros?: {
    musclePct?: number | null;
    bonePct?: number | null;
    liverPct?: number | null;
    organPct?: number | null;
    plantPct?: number | null;
  },
): MealRoutineValidationResult {
  if (slots.length === 0) {
    return {
      valid: true,
      missingCategories: [],
      emptyNameIndices: [],
      emptyCategoryIndices: [],
    };
  }

  const emptyNameIndices: number[] = [];
  const emptyCategoryIndices: number[] = [];
  const covered = new Set<IngredientCategory>();

  slots.forEach((slot, idx) => {
    if (!slot.name.trim()) {
      emptyNameIndices.push(idx);
    }
    if (slot.allowedCategories.length === 0) {
      emptyCategoryIndices.push(idx);
    }
    for (const cat of slot.allowedCategories) {
      covered.add(cat);
    }
  });

  const requiredGroups: RequiredMacroSlotGroup[] = [];
  const isCustom = dietStyle === 'CUSTOM';

  if (!isCustom || (customMacros?.musclePct ?? 70) > 0) {
    requiredGroups.push('MUSCLE_MEAT');
  }
  if (!isCustom || (customMacros?.bonePct ?? 12) > 0) {
    requiredGroups.push('RAW_MEATY_BONE');
  }
  if (!isCustom || (customMacros?.liverPct ?? 5) > 0) {
    requiredGroups.push('LIVER');
  }
  if (!isCustom || (customMacros?.organPct ?? 5) > 0) {
    requiredGroups.push('SECRETING_ORGAN');
  }
  if (dietStyle !== 'PREY_80_10_10' && (!isCustom || (customMacros?.plantPct ?? 8) > 0)) {
    requiredGroups.push('PLANT');
  }

  const missingCategories = requiredGroups.filter((group) => {
    if (group === 'PLANT') {
      return !covered.has('VEGETABLE') && !covered.has('FRUIT');
    }
    return !covered.has(group);
  });

  return {
    valid:
      emptyNameIndices.length === 0 &&
      emptyCategoryIndices.length === 0 &&
      missingCategories.length === 0,
    missingCategories,
    emptyNameIndices,
    emptyCategoryIndices,
  };
}
