// We verify that every core BARFiq math and planning file stays 100% deterministic with zero GenAI,
// and that optional language helpers strictly reject any task outside UI translation and language parsing.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  SEED_CATALOG_ITEMS,
  SEED_COMPOSITION_VERSIONS,
  SEED_INGREDIENTS,
} from '../../src/data/catalogSeed';
import { ALL_NUTRIENT_KEYS } from '../../src/data/nutrients';
import { calculateDogNutritionalNeeds } from '../../src/domain/dogNeeds';
import { generateWeeklyPlan } from '../../src/domain/mealPlanner';
import {
  auditFeedingHistory,
  generateCorrectiveShoppingList,
} from '../../src/domain/retrospectiveShopping';
import {
  assertLlmPurposeAllowed,
  parseNaturalFeedingPhrase,
  runBoundedLanguageTask,
} from '../../src/lib/i18nLanguageParser';
import type { Dog, FeedingSnapshot, StockLot } from '../../src/types/domain';

const TEST_DOG: Dog = {
  id: 'dog-det-1',
  householdId: 'hh-1',
  name: 'Rony',
  breedId: 'breed-border-collie',
  sex: 'MALE',
  birthDate: '2022-05-01',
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
  mealSlotRoutines: [
    { slotNumber: 1, name: 'Morning Bones', allowedCategories: ['RAW_MEATY_BONE'] },
    {
      slotNumber: 2,
      name: 'Evening Muscle & Organs',
      allowedCategories: ['MUSCLE_MEAT', 'LIVER', 'SECRETING_ORGAN', 'VEGETABLE', 'FRUIT'],
    },
  ],
  isActive: true,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  version: 1,
  syncStatus: 'SYNCED',
};

describe('BARFiq v2.2 determinism and GenAI boundaries', () => {
  it('guarantees zero LLM SDKs, zero network calls, and zero Math.random in src/domain/*', () => {
    const domainDir = join(process.cwd(), 'src', 'domain');
    const files = readdirSync(domainDir).filter((name) => name.endsWith('.ts'));
    expect(files.length).toBeGreaterThan(5);

    const forbiddenPatterns = [
      /from\s+['"](openai|@anthropic-ai|@google\/genai|@google\/generative-ai|langchain|ai)['"]/i,
      /\bfetch\s*\(/,
      /\bXMLHttpRequest\b/,
      /\bMath\.random\s*\(/,
    ];

    for (const file of files) {
      const source = readFileSync(join(domainDir, file), 'utf8');
      for (const pattern of forbiddenPatterns) {
        expect(pattern.test(source), `Forbidden non-deterministic or AI pattern ${pattern} in ${file}`).toBe(
          false,
        );
      }
    }
  });

  it('produces identical outputs across repeated ILP weekly plans and retrospective shopping audits', () => {
    const ctx = {
      ingredientsById: Object.fromEntries(SEED_INGREDIENTS.map((i) => [i.id, i])),
      catalogItemsById: Object.fromEntries(SEED_CATALOG_ITEMS.map((c) => [c.id, c])),
      compositionVersionsById: Object.fromEntries(SEED_COMPOSITION_VERSIONS.map((v) => [v.id, v])),
      recipeVersionsById: {},
      stockLotsById: {},
    };
    const stockLots: StockLot[] = [
      {
        id: 'lot-beef',
        householdId: 'hh-1',
        storageLocationId: 'loc-freezer',
        locationType: 'FREEZER',
        refKind: 'INGREDIENT',
        refId: 'ing-beef-chuck',
        label: 'Beef chuck',
        batchCode: 'B-1',
        initialGrams: 5000,
        remainingGrams: 5000,
        initialPortions: 10,
        remainingPortions: 10,
        preparedAt: '2026-12-01T00:00:00Z',
        expiresAt: '2027-02-01T00:00:00Z',
        updatedAt: '2026-12-01T00:00:00Z',
        version: 1,
        syncStatus: 'SYNCED',
      },
      {
        id: 'lot-bone',
        householdId: 'hh-1',
        storageLocationId: 'loc-freezer',
        locationType: 'FREEZER',
        refKind: 'INGREDIENT',
        refId: 'ing-lamb-ribs',
        label: 'Lamb ribs',
        batchCode: 'B-2',
        initialGrams: 2000,
        remainingGrams: 2000,
        initialPortions: 8,
        remainingPortions: 8,
        preparedAt: '2026-12-01T00:00:00Z',
        expiresAt: '2027-02-01T00:00:00Z',
        updatedAt: '2026-12-01T00:00:00Z',
        version: 1,
        syncStatus: 'SYNCED',
      },
    ];

    const targets = calculateDogNutritionalNeeds(TEST_DOG, '2026-12-08');
    const planRun1 = generateWeeklyPlan({
      dog: TEST_DOG,
      targets,
      startDate: '2026-12-08',
      days: 7,
      restrictions: [],
      stockLots,
      ctx,
      planId: 'plan-fixed',
      strictInventoryOnly: true,
    });
    const planRun2 = generateWeeklyPlan({
      dog: TEST_DOG,
      targets,
      startDate: '2026-12-08',
      days: 7,
      restrictions: [],
      stockLots,
      ctx,
      planId: 'plan-fixed',
      strictInventoryOnly: true,
    });

    expect(planRun1).toEqual(planRun2);

    const nutrientsKnownTotal = Object.fromEntries(
      ALL_NUTRIENT_KEYS.map((k) => [k, 0]),
    ) as FeedingSnapshot['nutrientsKnownTotal'];
    nutrientsKnownTotal.energy_kcal = 480;
    nutrientsKnownTotal.protein_g = 90;
    nutrientsKnownTotal.fat_g = 10;
    nutrientsKnownTotal.ca_g = 0.04;
    nutrientsKnownTotal.p_g = 0.84;
    nutrientsKnownTotal.zn_mg = 3.2;
    nutrientsKnownTotal.cu_mg = 0.16;
    nutrientsKnownTotal.epa_mg = 16;
    nutrientsKnownTotal.dha_mg = 32;

    const snapshot: FeedingSnapshot = {
      id: 'snap-1',
      feedingEventId: 'fe-1',
      dogId: TEST_DOG.id,
      householdId: 'hh-1',
      dogProfileVersionId: 'dpv-1',
      engineVersion: '2.0.0',
      capturedAt: '2026-12-06T08:00:00Z',
      totalGrams: 400,
      eligibilityStatusAtFeeding: 'SUITABLE',
      frozenItems: [
        {
          refKind: 'INGREDIENT',
          refId: 'ing-chicken-breast',
          label: 'Chicken breast',
          grams: 400,
          stockLotId: null,
        },
      ],
      nutrientsKnownTotal,
      nutrientsUnknownKeys: [],
      nutrientsCompletelyUnknownKeys: [],
      functionalTagsPresent: [],
      caToPRatio: 0.05,
      proteinGramsByGroup: { POULTRY: 400 },
      entityVersionRefs: {
        dogProfileVersionId: 'dpv-1',
        recipeVersionIds: [],
        compositionVersionIds: [],
      },
      syncStatus: 'SYNCED',
    };

    const audit1 = auditFeedingHistory({
      snapshots: [snapshot],
      targets,
      ctx,
      windowDays: 30,
      referenceNowIso: '2026-12-07T00:00:00Z',
    });
    const audit2 = auditFeedingHistory({
      snapshots: [snapshot],
      targets,
      ctx,
      windowDays: 30,
      referenceNowIso: '2026-12-07T00:00:00Z',
    });
    expect(audit1).toEqual(audit2);

    const shop1 = generateCorrectiveShoppingList({
      audit: audit1,
      dog: TEST_DOG,
      restrictions: [],
      stockLots,
      activeReservations: [],
      ctx,
      shoppingListId: 'list-1',
      householdId: 'hh-1',
    });
    const shop2 = generateCorrectiveShoppingList({
      audit: audit2,
      dog: TEST_DOG,
      restrictions: [],
      stockLots,
      activeReservations: [],
      ctx,
      shoppingListId: 'list-1',
      householdId: 'hh-1',
    });
    expect(shop1).toEqual(shop2);
  });

  it('strictly bounds optional LLM helpers to UI_TRANSLATION and LANGUAGE_PARSING and parses feeding phrases offline', async () => {
    expect(() => assertLlmPurposeAllowed('UI_TRANSLATION')).not.toThrow();
    expect(() => assertLlmPurposeAllowed('LANGUAGE_PARSING')).not.toThrow();
    expect(() => assertLlmPurposeAllowed('MEAL_PLANNING')).toThrow('GENAI_BOUNDARY_VIOLATION');
    expect(() => assertLlmPurposeAllowed('NUTRITION_MATH')).toThrow('GENAI_BOUNDARY_VIOLATION');

    const parsedCz = parseNaturalFeedingPhrase('250 g hovězí maso', SEED_INGREDIENTS);
    expect(parsedCz.grams).toBe(250);
    expect(parsedCz.matchedIngredientId).toBe('ing-beef-chuck');

    const parsedKg = parseNaturalFeedingPhrase('0.5 kg salmon', SEED_INGREDIENTS);
    expect(parsedKg.grams).toBe(500);
    expect(parsedKg.matchedIngredientId).toBe('ing-atlantic-salmon');

    // Verify bounded task rejects prohibited nutrition math tasks and sanitizes untrusted model text.
    await expect(
      runBoundedLanguageTask(
        { purpose: 'NUTRITION_MATH', inputText: 'compute calcium' },
        async () => '42',
      ),
    ).rejects.toThrow('GENAI_BOUNDARY_VIOLATION');

    const safeTranslation = await runBoundedLanguageTask(
      { purpose: 'UI_TRANSLATION', inputText: 'Uložit', targetLocale: 'en' },
      async () => '<script>alert(1)</script>Save',
    );
    expect(safeTranslation).toBe('Save');
  });
});
