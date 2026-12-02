// We assemble repeatable multi-day BARF menus that honor hard safety walls, expiring stock, and balanced nutrition.
// Zero randomness is used so identical household inputs always generate the exact same meal plan.
import type {
  Dog,
  DogNutritionalTargets,
  DogRestriction,
  Ingredient,
  IngredientCategory,
  MealPlan,
  PlannedMeal,
  PlannedMealItem,
  ShoppingItem,
  StockLot,
} from '../types/domain';
import { checkEligibility, type EligibilityCatalogContext } from './eligibilityEngine';
import { sortLotsFefo } from './recipeBatching';

export interface GenerateWeeklyPlanParams {
  dog: Dog;
  targets: DogNutritionalTargets;
  restrictions: DogRestriction[];
  stockLots: StockLot[];
  ctx: EligibilityCatalogContext;
  startDate: string; // YYYY-MM-DD
  days: number;
  planId: string;
}

export interface GeneratedWeeklyPlanResult {
  plan: MealPlan;
  meals: PlannedMeal[];
}

function addDaysIso(startDateIso: string, offsetDays: number): string {
  const date = new Date(`${startDateIso.slice(0, 10)}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offsetDays);
  return date.toISOString().slice(0, 10);
}

// We filter the pantry down to verified, non-forbidden choices, ranking preferred foods ahead of soft dislikes.
function getSafeIngredientsByCategory(
  category: IngredientCategory,
  restrictions: DogRestriction[],
  ctx: EligibilityCatalogContext,
): Ingredient[] {
  const all = Object.values(ctx.ingredientsById)
    .filter((ing) => ing.category === category)
    .sort((a, b) => a.id.localeCompare(b.id));

  const suitable: Ingredient[] = [];
  const preferenceOnly: Ingredient[] = [];

  for (const ing of all) {
    const verdict = checkEligibility('INGREDIENT', ing.id, restrictions, ctx);
    // Hard safety wall: FORBIDDEN and CANNOT_VERIFY never enter any auto-plan candidate pool.
    if (verdict.status === 'SUITABLE') {
      suitable.push(ing);
    } else if (verdict.status === 'PREFERENCE_ONLY') {
      preferenceOnly.push(ing);
    }
  }

  return [...suitable, ...preferenceOnly];
}

// We try to take the needed amount from safe, unexpired household stock (soonest expiry first) before picking a catalog item.
function pickItemWithStockPreference(
  category: IngredientCategory,
  neededGrams: number,
  dayIndex: number,
  virtualStockGrams: Map<string, number>,
  safeLotsFefo: StockLot[],
  restrictions: DogRestriction[],
  ctx: EligibilityCatalogContext,
): { refKind: 'INGREDIENT' | 'STOCK_LOT'; refId: string; label: string; grams: number } | null {
  const safeGrams = Math.max(1, Math.round(neededGrams));

  // First check safe household stock matching this BARF food group.
  for (const lot of safeLotsFefo) {
    const available = virtualStockGrams.get(lot.id) ?? 0;
    if (available < 5) {
      continue;
    }
    if (lot.refKind === 'INGREDIENT') {
      const ing = ctx.ingredientsById[lot.refId];
      if (ing && ing.category === category) {
        const take = Math.min(safeGrams, Math.round(available));
        virtualStockGrams.set(lot.id, available - take);
        return {
          refKind: 'STOCK_LOT',
          refId: lot.id,
          label: lot.label,
          grams: take,
        };
      }
    }
  }

  // Otherwise rotate deterministically across safe raw ingredients for natural variety.
  const candidates = getSafeIngredientsByCategory(category, restrictions, ctx);
  if (candidates.length === 0) {
    return null;
  }
  const chosen = candidates[dayIndex % candidates.length];
  return {
    refKind: 'INGREDIENT',
    refId: chosen.id,
    label: chosen.nameCs,
    grams: safeGrams,
  };
}

// We build a complete multi-day BARF schedule that respects stock expiry, allergies, and both nutrient layers.
export function generateWeeklyPlan(params: GenerateWeeklyPlanParams): GeneratedWeeklyPlanResult {
  const { dog, targets, restrictions, stockLots, ctx, startDate, days, planId } = params;
  const safeDays = Math.max(1, Math.min(30, days));
  const mealsPerDay = Math.max(1, Math.min(4, dog.mealsPerDay || 2));

  // Pre-filter household stock through the hard safety gate and keep only unexpired packs.
  const safeLotsFefo = sortLotsFefo(stockLots).filter((lot) => {
    if (lot.remainingGrams <= 0) {
      return false;
    }
    if (lot.expiresAt.slice(0, 10) < startDate.slice(0, 10)) {
      return false;
    }
    const verdict = checkEligibility('STOCK_LOT', lot.id, restrictions, ctx);
    return verdict.status === 'SUITABLE';
  });

  const virtualStockGrams = new Map<string, number>();
  for (const lot of safeLotsFefo) {
    virtualStockGrams.set(lot.id, lot.remainingGrams);
  }

  // Gather safe functional toppers so Layer 2 bioactives (antioxidants, probiotics, fiber) rotate every week.
  const safeFruits = getSafeIngredientsByCategory('FRUIT', restrictions, ctx);
  const safeVeggies = getSafeIngredientsByCategory('VEGETABLE', restrictions, ctx);
  const safeDairy = getSafeIngredientsByCategory('DAIRY_FERMENTED', restrictions, ctx);
  const safeFish = getSafeIngredientsByCategory('OILY_FISH', restrictions, ctx);
  const safeSupplements = getSafeIngredientsByCategory('SUPPLEMENT', restrictions, ctx);
  const safeKelp = safeSupplements.find((s) => s.id === 'ing-kelp-powder') ?? null;

  const meals: PlannedMeal[] = [];

  for (let dayIdx = 0; dayIdx < safeDays; dayIdx += 1) {
    const plannedDate = addDaysIso(startDate, dayIdx);

    // Split daily BARF grams cleanly across each feeding slot.
    const slotMuscle = Math.max(10, Math.round(targets.barfBreakdownGrams.muscleMeat / mealsPerDay));
    const slotBone = Math.max(5, Math.round(targets.barfBreakdownGrams.rawMeatyBone / mealsPerDay));
    const slotLiver = Math.max(2, Math.round(targets.barfBreakdownGrams.liver / mealsPerDay));
    const slotOrgan = Math.max(2, Math.round(targets.barfBreakdownGrams.secretingOrgan / mealsPerDay));
    const slotPlant = Math.max(5, Math.round(targets.barfBreakdownGrams.plantAndFunctional / mealsPerDay));

    for (let slot = 1; slot <= mealsPerDay; slot += 1) {
      const items: PlannedMealItem[] = [];
      let itemCounter = 0;

      const pushSafe = (
        picked: { refKind: 'INGREDIENT' | 'STOCK_LOT'; refId: string; label: string; grams: number } | null,
      ) => {
        if (!picked || picked.grams <= 0) {
          return;
        }
        const verdict = checkEligibility(picked.refKind, picked.refId, restrictions, ctx);
        // Final double-lock check guarantees zero FORBIDDEN or CANNOT_VERIFY leaks.
        if (!verdict.canAutoPlan) {
          return;
        }
        itemCounter += 1;
        items.push({
          id: `${planId}-d${dayIdx}-s${slot}-i${itemCounter}`,
          refKind: picked.refKind,
          refId: picked.refId,
          label: picked.label,
          grams: picked.grams,
          eligibilityAtPlanTime: verdict.status,
        });
      };

      // Rotate oily fish onto evening slot every second day to cover Omega-3 and Vitamin D cleanly.
      const isFishMeal = safeFish.length > 0 && dayIdx % 2 === 1 && slot === mealsPerDay;
      if (isFishMeal) {
        const fishGrams = Math.max(15, Math.round(slotMuscle * 0.35));
        const meatGrams = Math.max(10, slotMuscle - fishGrams);
        pushSafe(
          pickItemWithStockPreference(
            'MUSCLE_MEAT',
            meatGrams,
            dayIdx,
            virtualStockGrams,
            safeLotsFefo,
            restrictions,
            ctx,
          ),
        );
        pushSafe(
          pickItemWithStockPreference(
            'OILY_FISH',
            fishGrams,
            dayIdx,
            virtualStockGrams,
            safeLotsFefo,
            restrictions,
            ctx,
          ),
        );
      } else {
        pushSafe(
          pickItemWithStockPreference(
            'MUSCLE_MEAT',
            slotMuscle,
            dayIdx + slot - 1,
            virtualStockGrams,
            safeLotsFefo,
            restrictions,
            ctx,
          ),
        );
      }

      // Add raw meaty bone (or safe eggshell calcium fallback if all RMBs are restricted).
      const pickedBone = pickItemWithStockPreference(
        'RAW_MEATY_BONE',
        slotBone,
        dayIdx,
        virtualStockGrams,
        safeLotsFefo,
        restrictions,
        ctx,
      );
      if (pickedBone) {
        pushSafe(pickedBone);
      } else {
        const eggshell = safeSupplements.find((s) => s.id === 'ing-eggshell-powder');
        if (eggshell) {
          pushSafe({
            refKind: 'INGREDIENT',
            refId: eggshell.id,
            label: eggshell.nameCs,
            grams: Math.max(1, Math.round(targets.nutrients.ca_g.recommended! / 0.38 / mealsPerDay)),
          });
        }
      }

      // Morning slot carries liver; second slot (or single meal) carries secreting organ.
      if (slot === 1) {
        pushSafe(
          pickItemWithStockPreference(
            'LIVER',
            slotLiver * mealsPerDay,
            dayIdx,
            virtualStockGrams,
            safeLotsFefo,
            restrictions,
            ctx,
          ),
        );
      }
      if (slot === mealsPerDay) {
        pushSafe(
          pickItemWithStockPreference(
            'SECRETING_ORGAN',
            slotOrgan * mealsPerDay,
            dayIdx,
            virtualStockGrams,
            safeLotsFefo,
            restrictions,
            ctx,
          ),
        );
      }

      // Layer 2 functional rotation: veggies, berries (antioxidants), kefir/yogurt (probiotics), and iodine kelp micro-dose.
      if (slot === 1 && safeVeggies.length > 0) {
        const veg = safeVeggies[dayIdx % safeVeggies.length];
        pushSafe({
          refKind: 'INGREDIENT',
          refId: veg.id,
          label: veg.nameCs,
          grams: slotPlant,
        });
      } else if (safeFruits.length > 0) {
        const fruit = safeFruits[dayIdx % safeFruits.length];
        pushSafe({
          refKind: 'INGREDIENT',
          refId: fruit.id,
          label: fruit.nameCs,
          grams: Math.max(5, Math.round(slotPlant * 0.6)),
        });
      }

      if (slot === 1 && safeDairy.length > 0 && dayIdx % 2 === 0) {
        const dairy = safeDairy[dayIdx % safeDairy.length];
        pushSafe({
          refKind: 'INGREDIENT',
          refId: dairy.id,
          label: dairy.nameCs,
          grams: Math.max(10, Math.round(slotPlant * 0.7)),
        });
      }

      if (slot === 1 && safeKelp && dayIdx % 2 === 0) {
        pushSafe({
          refKind: 'INGREDIENT',
          refId: safeKelp.id,
          label: safeKelp.nameCs,
          grams: 1,
        });
      }

      meals.push({
        id: `${planId}-d${dayIdx}-s${slot}`,
        mealPlanId: planId,
        dogId: dog.id,
        plannedDate,
        mealSlot: slot,
        items,
        needsReview: false,
        reviewReason: null,
      });
    }
  }

  const endDate = addDaysIso(startDate, safeDays - 1);
  const plan: MealPlan = {
    id: planId,
    householdId: dog.householdId,
    dogId: dog.id,
    title: `${dog.name} (${startDate} - ${endDate})`,
    startDate,
    endDate,
    mode: 'AUTO_GENERATE',
    status: 'ACTIVE',
    reviewReason: null,
    createdAt: `${startDate}T00:00:00Z`,
    updatedAt: `${startDate}T00:00:00Z`,
    version: 1,
    syncStatus: 'PENDING_UPLOAD',
  };

  return { plan, meals };
}

// We repair an existing draft or flagged plan by swapping out any unsafe item with safe balanced replacements.
export function optimizeMealPlan(
  existingMeals: PlannedMeal[],
  params: GenerateWeeklyPlanParams,
): PlannedMeal[] {
  const { restrictions, ctx } = params;
  const freshFallback = generateWeeklyPlan({
    ...params,
    days: Math.max(1, existingMeals.length),
  }).meals;

  return existingMeals.map((meal, index) => {
    const safeExistingItems: PlannedMealItem[] = [];
    let removedGrams = 0;

    for (const item of meal.items) {
      const verdict = checkEligibility(item.refKind, item.refId, restrictions, ctx);
      if (verdict.canAutoPlan) {
        safeExistingItems.push({
          ...item,
          eligibilityAtPlanTime: verdict.status,
        });
      } else {
        removedGrams += item.grams;
      }
    }

    // If unsafe pieces were removed or the meal is empty, top up using safe fallback muscle/bone items.
    if (removedGrams > 0 || safeExistingItems.length === 0) {
      const safeMeat = getSafeIngredientsByCategory('MUSCLE_MEAT', restrictions, ctx)[0];
      if (safeMeat) {
        safeExistingItems.push({
          id: `${meal.id}-opt-meat`,
          refKind: 'INGREDIENT',
          refId: safeMeat.id,
          label: safeMeat.nameCs,
          grams: Math.max(20, Math.round(removedGrams || params.targets.dailyFoodGrams / 2)),
          eligibilityAtPlanTime: 'SUITABLE',
        });
      } else if (freshFallback[index]) {
        safeExistingItems.push(...freshFallback[index].items);
      }
    }

    return {
      ...meal,
      items: safeExistingItems,
      needsReview: false,
      reviewReason: null,
    };
  });
}

// We total every safe ingredient needed for a plan, subtract suitable home stock, and leave manual pricing optional.
export function generateShoppingListFromPlan(
  meals: PlannedMeal[],
  stockLots: StockLot[],
  restrictions: DogRestriction[],
  ctx: EligibilityCatalogContext,
  shoppingListId: string,
  householdId: string,
): ShoppingItem[] {
  const requiredByKey = new Map<
    string,
    { refKind: 'INGREDIENT' | 'CATALOG_ITEM' | 'RECIPE_VERSION'; refId: string; label: string; grams: number }
  >();

  for (const meal of meals) {
    for (const item of meal.items) {
      const verdict = checkEligibility(item.refKind, item.refId, restrictions, ctx);
      // Hard safety gate: never add FORBIDDEN or CANNOT_VERIFY items to a shopping list.
      if (!verdict.canAutoPlan) {
        continue;
      }

      let targetRefKind: 'INGREDIENT' | 'CATALOG_ITEM' | 'RECIPE_VERSION';
      let targetRefId: string;
      let targetLabel = item.label;

      if (item.refKind === 'STOCK_LOT') {
        const lot = ctx.stockLotsById[item.refId];
        if (!lot) {
          continue;
        }
        targetRefKind = lot.refKind;
        targetRefId = lot.refId;
        if (lot.refKind === 'INGREDIENT' && ctx.ingredientsById[lot.refId]) {
          targetLabel = ctx.ingredientsById[lot.refId].nameCs;
        }
      } else {
        targetRefKind = item.refKind;
        targetRefId = item.refId;
      }

      const key = `${targetRefKind}:${targetRefId}`;
      const existing = requiredByKey.get(key);
      if (existing) {
        existing.grams += item.grams;
      } else {
        requiredByKey.set(key, {
          refKind: targetRefKind,
          refId: targetRefId,
          label: targetLabel,
          grams: item.grams,
        });
      }
    }
  }

  // Sum suitable household stock per underlying reference so we only buy the actual shortfall.
  const inStockByKey = new Map<string, number>();
  for (const lot of stockLots) {
    if (lot.remainingGrams <= 0) {
      continue;
    }
    const verdict = checkEligibility('STOCK_LOT', lot.id, restrictions, ctx);
    if (!verdict.canAutoPlan) {
      continue;
    }
    const key = `${lot.refKind}:${lot.refId}`;
    inStockByKey.set(key, (inStockByKey.get(key) ?? 0) + lot.remainingGrams);
  }

  const items: ShoppingItem[] = [];
  const sortedEntries = Array.from(requiredByKey.entries()).sort(([a], [b]) => a.localeCompare(b));

  for (const [key, req] of sortedEntries) {
    const inStockGrams = Math.round(inStockByKey.get(key) ?? 0);
    const requiredGrams = Math.round(req.grams);
    const toBuyGrams = Math.max(0, requiredGrams - inStockGrams);

    items.push({
      id: `${shoppingListId}-${req.refId}`,
      shoppingListId,
      householdId,
      refKind: req.refKind,
      refId: req.refId,
      label: req.label,
      requiredGrams,
      inStockGrams,
      toBuyGrams,
      manualPrice: null, // Strictly optional user-entered purchase price
      isPurchased: toBuyGrams === 0,
      syncStatus: 'PENDING_UPLOAD',
    });
  }

  return items;
}
