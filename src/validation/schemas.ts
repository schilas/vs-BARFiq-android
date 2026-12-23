// We check every untrusted form entry at the front door so invalid weights, dates, or uploads never spoil saved data.
// Source: https://zod.dev/
import { z } from 'zod';

export const MealSlotRoutineSchema = z.object({
  slotNumber: z.number().int().min(1).max(6),
  name: z.string().trim().min(1, 'Zadejte název slotu').max(60),
  allowedCategories: z
    .array(
      z.enum([
        'MUSCLE_MEAT',
        'RAW_MEATY_BONE',
        'LIVER',
        'SECRETING_ORGAN',
        'OILY_FISH',
        'VEGETABLE',
        'FRUIT',
        'DAIRY_FERMENTED',
        'EGG',
        'OIL_FAT',
        'SUPPLEMENT',
      ]),
    )
    .min(1, 'Vyberte alespoň jednu kategorii v každém slotu'),
});

// We check dog profile inputs so weights, birth dates, and body scores stay within healthy real-world limits.
export const DogProfileInputSchema = z.object({
  name: z.string().trim().min(1, 'Zadejte jméno psa').max(80),
  breedId: z.string().trim().min(1, 'Vyberte plemeno'),
  sex: z.enum(['MALE', 'FEMALE']),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Použijte datum ve formátu RRRR-MM-DD'),
  isNeutered: z.boolean(),
  currentWeightKg: z.number().min(0.4, 'Hmotnost musí být alespoň 0,4 kg').max(120),
  targetWeightKg: z.number().min(0.4, 'Cílová hmotnost musí být alespoň 0,4 kg').max(120),
  lifeStage: z.enum([
    'PUPPY_GROWING',
    'YOUNG_ADULT',
    'ADULT',
    'SENIOR',
    'PREGNANT_LACTATING',
  ]),
  activityLevel: z.enum(['LOW', 'NORMAL', 'HIGH', 'WORKING_SPORT']),
  bcs: z.number().int().min(1).max(9),
  mcs: z.enum(['NORMAL', 'MILD_LOSS', 'MODERATE_LOSS', 'SEVERE_LOSS']),
  dietStyle: z.enum(['BARF_CLASSIC', 'PREY_80_10_10', 'MONOPROTEIN', 'CUSTOM']).optional(),
  monoproteinSource: z.string().nullable().optional(),
  mealSlotRoutines: z.array(MealSlotRoutineSchema).max(6).optional(),
  customMusclePct: z.number().min(0).max(100).nullable().optional(),
  customBonePct: z.number().min(0).max(100).nullable().optional(),
  customLiverPct: z.number().min(0).max(100).nullable().optional(),
  customSecretingOrganPct: z.number().min(0).max(100).nullable().optional(),
  customPlantPct: z.number().min(0).max(100).nullable().optional(),
  customDailyKcalOverride: z.number().min(100).max(15000).nullable().optional(),
});

// We check community product submissions before publishing them to the shared catalog.
export const CommunityProductInputSchema = z.object({
  brand: z.string().trim().min(1, 'Zadejte značku produktu').max(80),
  name: z.string().trim().min(2, 'Zadejte název produktu').max(120),
  itemType: z.enum(['BARF_MIX', 'CANNED', 'TREAT', 'SUPPLEMENT']),
  isCompositionComplete: z.boolean(),
  compositionLines: z
    .array(
      z.object({
        ingredientId: z.string().nullable(),
        rawLabelText: z.string().trim().min(1, 'Vyplňte text složky').max(200),
        percentage: z.number().min(0).max(100).nullable(),
        hasGenericDeclaration: z.boolean(),
      }),
    )
    .min(1, 'Přidejte alespoň jednu položku složení'),
});

// We check feeding weights so zero or negative meals cannot slip into the diary.
export const FeedingLogInputSchema = z.object({
  dogId: z.string().min(1, 'Vyberte psa'),
  fedAt: z.string().min(10, 'Zadejte datum a čas krmení'),
  grams: z.number().positive('Množství musí být větší než 0 g').max(10000),
  notes: z.string().max(500).default(''),
});

// We check freezer batch measurements before creating new storage lots.
export const BatchProductionInputSchema = z.object({
  recipeId: z.string().min(1, 'Vyberte recept'),
  actualYieldGrams: z.number().positive('Hmotnost dávky musí být větší než 0 g').max(100000),
  portionCount: z.number().int().min(1, 'Zadejte alespoň 1 porci').max(500),
  storageLocationId: z.string().min(1, 'Vyberte sklad'),
  batchCode: z.string().trim().min(1, 'Zadejte označení šarže').max(40),
  preparedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  expiresAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

// We check manual stock gram deductions so zero, negative, or absurd weights never corrupt freezer totals.
export const StockAdjustmentInputSchema = z.object({
  stockLotId: z.string().min(1, 'Vyberte skladovou šarži'),
  deductGrams: z.number().positive('Odečítané množství musí být větší než 0 g').max(100000),
  idempotencyKey: z.string().trim().min(1).max(160).optional(),
});

// We allow only safe photo formats and cap raw camera uploads before compression runs.
export const HealthEventInputSchema = z.object({
  eventType: z.enum(['STOOL', 'SYMPTOM', 'MEDICATION', 'VACCINATION', 'VET_VISIT']),
  title: z.string().trim().min(1, 'Zadejte název zdravotního záznamu').max(140),
  stoolScore: z.number().int().min(1).max(7).nullable().optional(),
  severity: z.number().int().min(1).max(5).nullable().optional(),
  medicationDosage: z.string().trim().max(80).nullable().optional(),
  medicationFrequency: z.string().trim().max(80).nullable().optional(),
  vaccineBatch: z.string().trim().max(60).nullable().optional(),
  nextDueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  notes: z.string().max(1000).default(''),
});

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;
export const MAX_RAW_IMAGE_BYTES = 15 * 1024 * 1024;
