// We assemble repeatable multi-day BARF menus that honor hard safety walls, expiring stock, and balanced nutrition.
// Zero randomness is used so identical household inputs always generate the exact same meal plan.
import type {
  AllergenGroupKey,
  Dog,
  DogNutritionalTargets,
  DogRestriction,
  FeedingSnapshot,
  Ingredient,
  IngredientCategory,
  MealPlan,
  MealSlotRoutine,
  PlannedMeal,
  PlannedMealItem,
  ShoppingItem,
  StockLot,
  StockReservation,
} from '../types/domain';
import { checkEligibility, type EligibilityCatalogContext } from './eligibilityEngine';
import { computeAvailableStockGrams, solveInventoryAllocation } from './ilpSolver';
import { sortLotsFefo } from './recipeBatching';
import {
  buildRotationPenalties,
  scoreIngredientRotationPenalty,
  type RotationPenaltyTable,
} from './rotationEngine';

export interface GenerateWeeklyPlanParams {
  dog: Dog;
  targets: DogNutritionalTargets;
  restrictions: DogRestriction[];
  stockLots: StockLot[];
  activeReservations?: StockReservation[];
  recentSnapshots?: FeedingSnapshot[];
  ctx: EligibilityCatalogContext;
  startDate: string; // YYYY-MM-DD
  days: number;
  planId: string;
}

export interface PlannedStockAllocation {
  stockLotId: string;
  plannedMealId: string;
  grams: number;
}

export interface GeneratedWeeklyPlanResult {
  plan: MealPlan;
  meals: PlannedMeal[];
  reservedAllocations: PlannedStockAllocation[];
  stockShortfallGrams: number;
}

function addDaysIso(startDateIso: string, offsetDays: number): string {
  const date = new Date(`${startDateIso.slice(0, 10)}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offsetDays);
  return date.toISOString().slice(0, 10);
}

// We check whether an ingredient respects a dog's Monoprotein elimination rule so zero foreign animal proteins sneak in.
function matchesMonoproteinRule(
  ing: Ingredient,
  monoproteinSource: AllergenGroupKey | null | undefined,
): boolean {
  if (!monoproteinSource) {
    return true;
  }
  // Plant-only foods and mineral supplements carry zero animal protein allergens and remain allowed unless restricted.
  if (ing.allergenGroups.length === 0) {
    return true;
  }
  return ing.allergenGroups.includes(monoproteinSource);
}

const PREY_EXCLUDED_CATEGORIES = new Set<IngredientCategory>([
  'VEGETABLE',
  'FRUIT',
  'DAIRY_FERMENTED',
]);

// We unwrap any pantry pack (raw ingredient, commercial mix, or freezer recipe) down to its base ingredients
// so diet-style checks like Monoprotein and PREY never let a hidden ingredient slip past.
function collectUnderlyingIngredients(
  refKind: StockLot['refKind'],
  refId: string,
  ctx: EligibilityCatalogContext,
  visited: Set<string> = new Set<string>(),
): Ingredient[] {
  const visitKey = `${refKind}:${refId}`;
  if (visited.has(visitKey)) {
    return [];
  }
  const nextVisited = new Set(visited);
  nextVisited.add(visitKey);

  if (refKind === 'INGREDIENT') {
    const ing = ctx.ingredientsById[refId];
    return ing ? [ing] : [];
  }

  if (refKind === 'CATALOG_ITEM') {
    const item = ctx.catalogItemsById[refId];
    const comp = item ? ctx.compositionVersionsById[item.activeCompositionVersionId] : undefined;
    if (!comp) {
      return [];
    }
    const result: Ingredient[] = [];
    for (const line of comp.lines) {
      if (line.ingredientId) {
        const ing = ctx.ingredientsById[line.ingredientId];
        if (ing) {
          result.push(ing);
        }
      }
    }
    return result;
  }

  const rv = ctx.recipeVersionsById[refId];
  if (!rv) {
    return [];
  }
  const result: Ingredient[] = [];
  for (const line of rv.lines) {
    result.push(...collectUnderlyingIngredients(line.refKind, line.refId, ctx, nextVisited));
  }
  return result;
}

// We identify a stock pack's single BARF food group so swaps only trade muscle for muscle, liver for liver, etc.
export function resolveStockLotCategory(
  lot: StockLot,
  ctx: EligibilityCatalogContext,
): IngredientCategory | null {
  if (lot.refKind === 'INGREDIENT') {
    return ctx.ingredientsById[lot.refId]?.category ?? null;
  }
  const leaves = collectUnderlyingIngredients(lot.refKind, lot.refId, ctx);
  if (leaves.length === 0) {
    return null;
  }
  const categories = new Set(leaves.map((ing) => ing.category));
  return categories.size === 1 ? leaves[0].category : null;
}

// We check whether a household stock pack obeys the active dog's diet style (PREY 0% plant or Monoprotein).
export function stockLotMatchesDogDietStyle(
  lot: StockLot,
  dog: Dog,
  ctx: EligibilityCatalogContext,
): boolean {
  const dietStyle = dog.dietStyle ?? 'BARF_CLASSIC';
  const monoproteinSource = dietStyle === 'MONOPROTEIN' ? dog.monoproteinSource ?? null : null;
  const isPreyMode = dietStyle === 'PREY_80_10_10';

  if (!monoproteinSource && !isPreyMode) {
    return true;
  }

  const leaves = collectUnderlyingIngredients(lot.refKind, lot.refId, ctx);
  if (leaves.length === 0) {
    return false;
  }

  if (isPreyMode && leaves.some((ing) => PREY_EXCLUDED_CATEGORIES.has(ing.category))) {
    return false;
  }

  if (monoproteinSource && leaves.some((ing) => !matchesMonoproteinRule(ing, monoproteinSource))) {
    return false;
  }

  return true;
}

// We gather only safe, unexpired, unreserved home packs belonging to this household so no outside or locked food slips in.
function buildEligibleStockPool(
  dog: Dog,
  stockLots: StockLot[],
  activeReservations: StockReservation[],
  restrictions: DogRestriction[],
  ctx: EligibilityCatalogContext,
  startDate: string,
): { safeLotsFefo: StockLot[]; safeLotsById: Record<string, StockLot>; virtualStockGrams: Map<string, number> } {
  const virtualStockGrams = new Map<string, number>();
  const safeLotsById: Record<string, StockLot> = {};
  const safeLotsFefo = sortLotsFefo(stockLots).filter((lot) => {
    if (lot.householdId !== dog.householdId || lot.remainingGrams <= 0) {
      return false;
    }
    const available = computeAvailableStockGrams(lot, activeReservations);
    if (available <= 0) {
      return false;
    }
    if (lot.expiresAt.slice(0, 10) < startDate.slice(0, 10)) {
      return false;
    }
    const verdict = checkEligibility('STOCK_LOT', lot.id, restrictions, ctx);
    if (verdict.status !== 'SUITABLE') {
      return false;
    }
    if (!stockLotMatchesDogDietStyle(lot, dog, ctx)) {
      return false;
    }
    virtualStockGrams.set(lot.id, available);
    safeLotsById[lot.id] = lot;
    return true;
  });

  return { safeLotsFefo, safeLotsById, virtualStockGrams };
}

export interface GetSwapCandidatesParams {
  dog: Dog;
  restrictions: DogRestriction[];
  stockLots: StockLot[];
  activeReservations: StockReservation[];
  ctx: EligibilityCatalogContext;
  mealPlanId: string;
  plannedMealId: string;
  plannedDate: string;
  currentItem: PlannedMealItem;
}

export interface EligibleSwapCandidate {
  lot: StockLot;
  availableGrams: number;
  category: IngredientCategory | null;
  eligibilityStatus: 'SUITABLE' | 'PREFERENCE_ONLY';
}

// We list only safe, unexpired, same-category home stock packs that can replace a planned meal line without oversubscribing stock.
export function getEligibleSwapCandidates(params: GetSwapCandidatesParams): EligibleSwapCandidate[] {
  const {
    dog,
    restrictions,
    stockLots,
    activeReservations,
    ctx,
    mealPlanId,
    plannedMealId,
    plannedDate,
    currentItem,
  } = params;

  const refDay = plannedDate.slice(0, 10);
  const currentLot =
    currentItem.refKind === 'STOCK_LOT'
      ? (stockLots.find((l) => l.id === currentItem.refId) ?? ctx.stockLotsById[currentItem.refId])
      : undefined;
  const sourceCategory = currentLot ? resolveStockLotCategory(currentLot, ctx) : null;

  // Credit back only the edited meal line's own active reservation on its current stock pack.
  const ownLockCreditByLot = new Map<string, number>();
  if (currentItem.refKind === 'STOCK_LOT') {
    const matchingOwnLockGrams = activeReservations
      .filter(
        (r) =>
          r.status === 'ACTIVE' &&
          r.mealPlanId === mealPlanId &&
          r.plannedMealId === plannedMealId &&
          r.stockLotId === currentItem.refId,
      )
      .reduce((sum, r) => sum + Math.max(0, r.reservedGrams), 0);
    if (matchingOwnLockGrams > 0) {
      ownLockCreditByLot.set(
        currentItem.refId,
        Math.min(Math.max(0, currentItem.grams), matchingOwnLockGrams),
      );
    }
  }

  const candidates: EligibleSwapCandidate[] = [];
  for (const lot of sortLotsFefo(stockLots)) {
    if (lot.householdId !== dog.householdId || lot.remainingGrams <= 0) {
      continue;
    }
    if (lot.expiresAt.slice(0, 10) < refDay) {
      continue;
    }
    const lotCategory = resolveStockLotCategory(lot, ctx);
    if (sourceCategory !== null) {
      if (lotCategory !== sourceCategory) {
        continue;
      }
    } else if (lot.id !== currentItem.refId) {
      continue;
    }

    const verdict = checkEligibility('STOCK_LOT', lot.id, restrictions, ctx);
    if (!verdict.canAutoPlan) {
      continue;
    }
    if (!stockLotMatchesDogDietStyle(lot, dog, ctx)) {
      continue;
    }

    const baseAvailable = computeAvailableStockGrams(lot, activeReservations);
    const credit = ownLockCreditByLot.get(lot.id) ?? 0;
    const effectiveAvailable = Math.min(
      lot.remainingGrams,
      Math.round((baseAvailable + credit) * 10) / 10,
    );
    if (effectiveAvailable <= 0) {
      continue;
    }

    candidates.push({
      lot,
      availableGrams: effectiveAvailable,
      category: lotCategory,
      eligibilityStatus: verdict.status === 'PREFERENCE_ONLY' ? 'PREFERENCE_ONLY' : 'SUITABLE',
    });
  }

  return candidates;
}

// We draw portions strictly from unreserved home stock via deterministic ILP math and never invent unstocked catalog food.
function pickStockItemsForCategory(
  category: IngredientCategory,
  neededGrams: number,
  virtualStockGrams: Map<string, number>,
  safeLotsFefo: StockLot[],
  ctx: EligibilityCatalogContext,
  monoproteinSource?: AllergenGroupKey | null,
  rotationTable?: RotationPenaltyTable,
  referenceDateIso?: string,
  requiredIngredientId?: string,
): Array<{ refKind: 'STOCK_LOT'; refId: string; label: string; grams: number }> {
  const safeGrams = Math.max(1, Math.round(neededGrams));
  const stepGrams = safeGrams < 5 ? 1 : 5;

  // Pick only unreserved, unexpired matching packs from the household pantry or freezer.
  const refDay = referenceDateIso ? referenceDateIso.slice(0, 10) : null;
  const matchingLots = safeLotsFefo.filter((lot) => {
    const available = virtualStockGrams.get(lot.id) ?? 0;
    if (available < stepGrams || lot.refKind !== 'INGREDIENT') {
      return false;
    }
    // Never schedule a pack for a meal date that falls after its expiration date.
    if (refDay && lot.expiresAt.slice(0, 10) < refDay) {
      return false;
    }
    if (requiredIngredientId && lot.refId !== requiredIngredientId) {
      return false;
    }
    const ing = ctx.ingredientsById[lot.refId];
    return Boolean(ing && ing.category === category && matchesMonoproteinRule(ing, monoproteinSource));
  });

  if (matchingLots.length === 0) {
    return [];
  }

  const refMs = Date.parse(`${(referenceDateIso ?? '2026-12-07').slice(0, 10)}T00:00:00Z`);
  const ilpSolution = solveInventoryAllocation({
    targetGrams: safeGrams,
    stepGrams,
    candidates: matchingLots.map((lot) => {
      const available = virtualStockGrams.get(lot.id) ?? 0;
      const expMs = Date.parse(lot.expiresAt);
      const daysUntilExpiry = Number.isFinite(expMs)
        ? Math.max(0, Math.round((expMs - refMs) / (24 * 60 * 60 * 1000)))
        : 30;
      const fefoUrgencyBonus = Math.max(0, 15 - Math.min(15, daysUntilExpiry));
      const ing = ctx.ingredientsById[lot.refId];
      const rotationPenalty =
        rotationTable && ing ? scoreIngredientRotationPenalty(ing, rotationTable) : 0;

      return {
        lotId: lot.id,
        availableGrams: available,
        fefoUrgencyBonus,
        rotationPenalty,
      };
    }),
  });

  const picked: Array<{ refKind: 'STOCK_LOT'; refId: string; label: string; grams: number }> = [];
  for (const alloc of ilpSolution.allocations) {
    const lot = matchingLots.find((l) => l.id === alloc.lotId);
    if (!lot) {
      continue;
    }
    const available = virtualStockGrams.get(lot.id) ?? 0;
    const clampedTake = Math.min(alloc.allocatedGrams, available);
    if (clampedTake > 0) {
      virtualStockGrams.set(lot.id, Math.max(0, Math.round((available - clampedTake) * 10) / 10));
      picked.push({
        refKind: 'STOCK_LOT',
        refId: lot.id,
        label: lot.label,
        grams: clampedTake,
      });
    }
  }

  return picked;
}

// We return custom meal-slot routines sorted by slot number when the owner defined them, or null for default splitting.
function resolveMealSlotRoutines(dog: Dog): MealSlotRoutine[] | null {
  if (dog.mealSlotRoutines && dog.mealSlotRoutines.length > 0) {
    return [...dog.mealSlotRoutines].sort((a, b) => a.slotNumber - b.slotNumber);
  }
  return null;
}

// We build a complete multi-day BARF schedule strictly from unreserved household stock, honoring expiry, allergies, and diet style.
export function generateWeeklyPlan(params: GenerateWeeklyPlanParams): GeneratedWeeklyPlanResult {
  const {
    dog,
    targets,
    restrictions,
    stockLots,
    activeReservations = [],
    recentSnapshots = [],
    ctx,
    startDate,
    days,
    planId,
  } = params;
  const safeDays = Math.max(1, Math.min(30, days));
  const customRoutines = resolveMealSlotRoutines(dog);
  const mealsPerDay = customRoutines
    ? customRoutines.length
    : Math.max(1, Math.min(4, dog.mealsPerDay || 2));
  const dietStyle = dog.dietStyle ?? 'BARF_CLASSIC';
  const isPreyMode = dietStyle === 'PREY_80_10_10';
  const monoproteinSource = dietStyle === 'MONOPROTEIN' ? dog.monoproteinSource ?? null : null;

  // Pre-filter household stock through the hard safety gate and compute strict AvailableStock = remaining - activeReservations.
  const { safeLotsFefo, virtualStockGrams } = buildEligibleStockPool(
    dog,
    stockLots,
    activeReservations,
    restrictions,
    ctx,
    startDate,
  );

  // Check if at least one unreserved, unexpired home pack exists for a given food group on the target date
  // so we do not shrink other portions for a pack that already expired mid-week.
  const hasStockedCategory = (category: IngredientCategory, dateIso: string): boolean => {
    const dayKey = dateIso.slice(0, 10);
    return safeLotsFefo.some((lot) => {
      if (
        lot.refKind !== 'INGREDIENT' ||
        (virtualStockGrams.get(lot.id) ?? 0) < 1 ||
        lot.expiresAt.slice(0, 10) < dayKey
      ) {
        return false;
      }
      const ing = ctx.ingredientsById[lot.refId];
      return Boolean(ing && ing.category === category && matchesMonoproteinRule(ing, monoproteinSource));
    });
  };

  const meals: PlannedMeal[] = [];
  let totalTargetGrams = 0;

  for (let dayIdx = 0; dayIdx < safeDays; dayIdx += 1) {
    const plannedDate = addDaysIso(startDate, dayIdx);
    // Compute deterministic 1-5 day cooldown penalties from recent logs and already scheduled earlier days.
    const dayRotationTable = buildRotationPenalties(recentSnapshots, meals, plannedDate, ctx);

    // If the owner defined custom meal slot routines (e.g., Morning=Bones, Evening=Muscle), route each food group into matching slots.
    if (customRoutines) {
      const countSlotsAllowing = (cat: IngredientCategory): number =>
        customRoutines.filter((r) => r.allowedCategories.includes(cat)).length;

      const muscleSlots = Math.max(1, countSlotsAllowing('MUSCLE_MEAT'));
      const boneSlots = Math.max(1, countSlotsAllowing('RAW_MEATY_BONE'));
      const liverSlots = Math.max(1, countSlotsAllowing('LIVER'));
      const organSlots = Math.max(1, countSlotsAllowing('SECRETING_ORGAN'));
      const plantSlots = Math.max(
        1,
        customRoutines.filter(
          (r) =>
            r.allowedCategories.includes('VEGETABLE') || r.allowedCategories.includes('FRUIT'),
        ).length,
      );

      for (const routine of customRoutines) {
        const items: PlannedMealItem[] = [];
        let itemCounter = 0;
        const allowed = new Set<IngredientCategory>(routine.allowedCategories);

        const pushSafeAll = (
          picks: Array<{ refKind: 'STOCK_LOT'; refId: string; label: string; grams: number }>,
        ) => {
          for (const picked of picks) {
            if (picked.grams <= 0) {
              continue;
            }
            const verdict = checkEligibility(picked.refKind, picked.refId, restrictions, ctx);
            if (!verdict.canAutoPlan) {
              continue;
            }
            itemCounter += 1;
            items.push({
              id: `${planId}-d${dayIdx}-s${routine.slotNumber}-i${itemCounter}`,
              refKind: picked.refKind,
              refId: picked.refId,
              label: picked.label,
              grams: picked.grams,
              eligibilityAtPlanTime: verdict.status,
            });
          }
        };

        if (allowed.has('MUSCLE_MEAT') && targets.barfBreakdownGrams.muscleMeat > 0) {
          const grams = Math.max(10, Math.round(targets.barfBreakdownGrams.muscleMeat / muscleSlots));
          totalTargetGrams += grams;
          pushSafeAll(
            pickStockItemsForCategory(
              'MUSCLE_MEAT',
              grams,
              virtualStockGrams,
              safeLotsFefo,
              ctx,
              monoproteinSource,
              dayRotationTable,
              plannedDate,
            ),
          );
        }

        if (allowed.has('OILY_FISH') && hasStockedCategory('OILY_FISH', plannedDate)) {
          const grams = Math.max(15, Math.round(targets.barfBreakdownGrams.muscleMeat * 0.2));
          totalTargetGrams += grams;
          pushSafeAll(
            pickStockItemsForCategory(
              'OILY_FISH',
              grams,
              virtualStockGrams,
              safeLotsFefo,
              ctx,
              monoproteinSource,
              dayRotationTable,
              plannedDate,
            ),
          );
        }

        if (allowed.has('RAW_MEATY_BONE') && targets.barfBreakdownGrams.rawMeatyBone > 0) {
          const grams = Math.max(5, Math.round(targets.barfBreakdownGrams.rawMeatyBone / boneSlots));
          totalTargetGrams += grams;
          const pickedBones = pickStockItemsForCategory(
            'RAW_MEATY_BONE',
            grams,
            virtualStockGrams,
            safeLotsFefo,
            ctx,
            monoproteinSource,
            dayRotationTable,
            plannedDate,
          );
          if (pickedBones.length > 0) {
            pushSafeAll(pickedBones);
          } else {
            // Only use eggshell calcium if the household actually has an unreserved eggshell pack in stock.
            const eggshellGrams = Math.max(
              1,
              Math.round((targets.nutrients.ca_g.recommended ?? 1) / 0.38 / boneSlots),
            );
            pushSafeAll(
              pickStockItemsForCategory(
                'SUPPLEMENT',
                eggshellGrams,
                virtualStockGrams,
                safeLotsFefo,
                ctx,
                monoproteinSource,
                dayRotationTable,
                plannedDate,
                'ing-eggshell-powder',
              ),
            );
          }
        }

        if (allowed.has('LIVER') && targets.barfBreakdownGrams.liver > 0) {
          const grams = Math.max(2, Math.round(targets.barfBreakdownGrams.liver / liverSlots));
          totalTargetGrams += grams;
          pushSafeAll(
            pickStockItemsForCategory(
              'LIVER',
              grams,
              virtualStockGrams,
              safeLotsFefo,
              ctx,
              monoproteinSource,
              dayRotationTable,
              plannedDate,
            ),
          );
        }

        if (allowed.has('SECRETING_ORGAN') && targets.barfBreakdownGrams.secretingOrgan > 0) {
          const grams = Math.max(2, Math.round(targets.barfBreakdownGrams.secretingOrgan / organSlots));
          totalTargetGrams += grams;
          pushSafeAll(
            pickStockItemsForCategory(
              'SECRETING_ORGAN',
              grams,
              virtualStockGrams,
              safeLotsFefo,
              ctx,
              monoproteinSource,
              dayRotationTable,
              plannedDate,
            ),
          );
        }

        if (!isPreyMode && targets.barfBreakdownGrams.plantAndFunctional > 0) {
          const plantGrams = Math.max(
            5,
            Math.round(targets.barfBreakdownGrams.plantAndFunctional / plantSlots),
          );
          if (allowed.has('VEGETABLE') || allowed.has('FRUIT')) {
            totalTargetGrams += plantGrams;
            const vegPicks = allowed.has('VEGETABLE')
              ? pickStockItemsForCategory(
                  'VEGETABLE',
                  plantGrams,
                  virtualStockGrams,
                  safeLotsFefo,
                  ctx,
                  monoproteinSource,
                  dayRotationTable,
                  plannedDate,
                )
              : [];
            if (vegPicks.length > 0) {
              pushSafeAll(vegPicks);
            } else if (allowed.has('FRUIT')) {
              pushSafeAll(
                pickStockItemsForCategory(
                  'FRUIT',
                  plantGrams,
                  virtualStockGrams,
                  safeLotsFefo,
                  ctx,
                  monoproteinSource,
                  dayRotationTable,
                  plannedDate,
                ),
              );
            }
          }
        }

        if (!isPreyMode && allowed.has('DAIRY_FERMENTED') && dayIdx % 2 === 0) {
          pushSafeAll(
            pickStockItemsForCategory(
              'DAIRY_FERMENTED',
              25,
              virtualStockGrams,
              safeLotsFefo,
              ctx,
              monoproteinSource,
              dayRotationTable,
              plannedDate,
            ),
          );
        }

        meals.push({
          id: `${planId}-d${dayIdx}-s${routine.slotNumber}`,
          mealPlanId: planId,
          dogId: dog.id,
          plannedDate,
          mealSlot: routine.slotNumber,
          slotName: routine.name,
          items,
          needsReview: false,
          reviewReason: null,
        });
      }
      continue;
    }

    // Split daily BARF grams cleanly across each feeding slot while respecting explicit 0% custom macros.
    const slotMuscle =
      targets.barfBreakdownGrams.muscleMeat > 0
        ? Math.max(10, Math.round(targets.barfBreakdownGrams.muscleMeat / mealsPerDay))
        : 0;
    const slotBone =
      targets.barfBreakdownGrams.rawMeatyBone > 0
        ? Math.max(5, Math.round(targets.barfBreakdownGrams.rawMeatyBone / mealsPerDay))
        : 0;
    const slotPlant =
      !isPreyMode && targets.barfBreakdownGrams.plantAndFunctional > 0
        ? Math.max(5, Math.round(targets.barfBreakdownGrams.plantAndFunctional / mealsPerDay))
        : 0;

    for (let slot = 1; slot <= mealsPerDay; slot += 1) {
      const items: PlannedMealItem[] = [];
      let itemCounter = 0;

      const pushSafeAll = (
        picks: Array<{ refKind: 'STOCK_LOT'; refId: string; label: string; grams: number }>,
      ) => {
        for (const picked of picks) {
          if (picked.grams <= 0) {
            continue;
          }
          const verdict = checkEligibility(picked.refKind, picked.refId, restrictions, ctx);
          // Final double-lock check guarantees zero FORBIDDEN or CANNOT_VERIFY leaks.
          if (!verdict.canAutoPlan) {
            continue;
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
        }
      };

      // Rotate stocked oily fish onto evening slot every second day to cover Omega-3 and Vitamin D cleanly.
      if (slotMuscle > 0) {
        const isFishMeal =
          hasStockedCategory('OILY_FISH', plannedDate) &&
          !monoproteinSource &&
          dayIdx % 2 === 1 &&
          slot === mealsPerDay;
        totalTargetGrams += slotMuscle;
        if (isFishMeal) {
          const fishGrams = Math.max(15, Math.round(slotMuscle * 0.35));
          const meatGrams = Math.max(10, slotMuscle - fishGrams);
          pushSafeAll(
            pickStockItemsForCategory(
              'MUSCLE_MEAT',
              meatGrams,
              virtualStockGrams,
              safeLotsFefo,
              ctx,
              monoproteinSource,
              dayRotationTable,
              plannedDate,
            ),
          );
          pushSafeAll(
            pickStockItemsForCategory(
              'OILY_FISH',
              fishGrams,
              virtualStockGrams,
              safeLotsFefo,
              ctx,
              monoproteinSource,
              dayRotationTable,
              plannedDate,
            ),
          );
        } else {
          pushSafeAll(
            pickStockItemsForCategory(
              'MUSCLE_MEAT',
              slotMuscle,
              virtualStockGrams,
              safeLotsFefo,
              ctx,
              monoproteinSource,
              dayRotationTable,
              plannedDate,
            ),
          );
        }
      }

      // Add stocked raw meaty bone (or stocked eggshell calcium if no bone lot is available).
      if (slotBone > 0) {
        totalTargetGrams += slotBone;
        const pickedBones = pickStockItemsForCategory(
          'RAW_MEATY_BONE',
          slotBone,
          virtualStockGrams,
          safeLotsFefo,
          ctx,
          monoproteinSource,
          dayRotationTable,
          plannedDate,
        );
        if (pickedBones.length > 0) {
          pushSafeAll(pickedBones);
        } else {
          const eggshellGrams = Math.max(
            1,
            Math.round((targets.nutrients.ca_g.recommended ?? 1) / 0.38 / mealsPerDay),
          );
          pushSafeAll(
            pickStockItemsForCategory(
              'SUPPLEMENT',
              eggshellGrams,
              virtualStockGrams,
              safeLotsFefo,
              ctx,
              monoproteinSource,
              dayRotationTable,
              plannedDate,
              'ing-eggshell-powder',
            ),
          );
        }
      }

      // Morning slot carries liver; second slot (or single meal) carries secreting organ.
      // We use the exact daily organ target directly so small-dog rations are never multiplied up by mealsPerDay (CQ-8).
      if (slot === 1 && targets.barfBreakdownGrams.liver > 0) {
        const liverTarget = Math.max(2, Math.round(targets.barfBreakdownGrams.liver));
        totalTargetGrams += liverTarget;
        pushSafeAll(
          pickStockItemsForCategory(
            'LIVER',
            liverTarget,
            virtualStockGrams,
            safeLotsFefo,
            ctx,
            monoproteinSource,
            dayRotationTable,
            plannedDate,
          ),
        );
      }
      if (slot === mealsPerDay && targets.barfBreakdownGrams.secretingOrgan > 0) {
        const organTarget = Math.max(2, Math.round(targets.barfBreakdownGrams.secretingOrgan));
        totalTargetGrams += organTarget;
        pushSafeAll(
          pickStockItemsForCategory(
            'SECRETING_ORGAN',
            organTarget,
            virtualStockGrams,
            safeLotsFefo,
            ctx,
            monoproteinSource,
            dayRotationTable,
            plannedDate,
          ),
        );
      }

      // Layer 2 functional rotation strictly from stocked home items (omitted in PREY 80/10/10).
      if (!isPreyMode && slotPlant > 0) {
        totalTargetGrams += slotPlant;
        if (slot === 1) {
          pushSafeAll(
            pickStockItemsForCategory(
              'VEGETABLE',
              slotPlant,
              virtualStockGrams,
              safeLotsFefo,
              ctx,
              monoproteinSource,
              dayRotationTable,
              plannedDate,
            ),
          );
        } else {
          pushSafeAll(
            pickStockItemsForCategory(
              'FRUIT',
              Math.max(5, Math.round(slotPlant * 0.6)),
              virtualStockGrams,
              safeLotsFefo,
              ctx,
              monoproteinSource,
              dayRotationTable,
              plannedDate,
            ),
          );
        }

        if (slot === 1 && dayIdx % 2 === 0) {
          pushSafeAll(
            pickStockItemsForCategory(
              'DAIRY_FERMENTED',
              Math.max(10, Math.round(slotPlant * 0.7)),
              virtualStockGrams,
              safeLotsFefo,
              ctx,
              monoproteinSource,
              dayRotationTable,
              plannedDate,
            ),
          );
          pushSafeAll(
            pickStockItemsForCategory(
              'SUPPLEMENT',
              1,
              virtualStockGrams,
              safeLotsFefo,
              ctx,
              monoproteinSource,
              dayRotationTable,
              plannedDate,
              'ing-kelp-powder',
            ),
          );
        }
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

  const reservedAllocations: PlannedStockAllocation[] = [];
  let totalAllocatedGrams = 0;
  for (const meal of meals) {
    for (const item of meal.items) {
      if (item.refKind === 'STOCK_LOT' && item.grams > 0) {
        totalAllocatedGrams += item.grams;
        reservedAllocations.push({
          stockLotId: item.refId,
          plannedMealId: meal.id,
          grams: item.grams,
        });
      }
    }
  }

  return {
    plan,
    meals,
    reservedAllocations,
    stockShortfallGrams: Math.max(0, Math.round(totalTargetGrams - totalAllocatedGrams)),
  };
}

// We repair an existing draft or flagged plan strictly from unreserved home stock, removing unsafe or unstocked items.
export function optimizeMealPlan(
  existingMeals: PlannedMeal[],
  params: GenerateWeeklyPlanParams,
): PlannedMeal[] {
  const {
    dog,
    targets,
    restrictions,
    stockLots,
    activeReservations = [],
    recentSnapshots = [],
    ctx,
    startDate,
  } = params;
  const dietStyle = dog.dietStyle ?? 'BARF_CLASSIC';
  const monoproteinSource = dietStyle === 'MONOPROTEIN' ? dog.monoproteinSource ?? null : null;

  const { safeLotsFefo, safeLotsById, virtualStockGrams } = buildEligibleStockPool(
    dog,
    stockLots,
    activeReservations,
    restrictions,
    ctx,
    startDate,
  );

  const optimizedMeals: PlannedMeal[] = [];

  for (const meal of existingMeals) {
    const mealDay = meal.plannedDate.slice(0, 10);
    const dayRotationTable = buildRotationPenalties(
      recentSnapshots,
      optimizedMeals,
      meal.plannedDate,
      ctx,
    );
    const safeExistingItems: PlannedMealItem[] = [];
    let removedGrams = 0;

    for (const item of meal.items) {
      const lot = item.refKind === 'STOCK_LOT' ? safeLotsById[item.refId] : undefined;
      const available = lot ? (virtualStockGrams.get(lot.id) ?? 0) : 0;
      const isUnexpiredForMeal = Boolean(lot && lot.expiresAt.slice(0, 10) >= mealDay);
      const verdict = checkEligibility(item.refKind, item.refId, restrictions, ctx);

      if (
        lot &&
        isUnexpiredForMeal &&
        verdict.status === 'SUITABLE' &&
        available > 0 &&
        item.grams > 0
      ) {
        const clampedGrams = Math.min(item.grams, available);
        virtualStockGrams.set(
          lot.id,
          Math.max(0, Math.round((available - clampedGrams) * 10) / 10),
        );
        safeExistingItems.push({
          ...item,
          grams: clampedGrams,
          eligibilityAtPlanTime: verdict.status,
        });
        if (clampedGrams < item.grams) {
          removedGrams += item.grams - clampedGrams;
        }
      } else {
        removedGrams += Math.max(0, item.grams);
      }
    }

    // If unsafe or unstocked pieces were removed, top up strictly from remaining unreserved household stock.
    if (removedGrams > 0 || safeExistingItems.length === 0) {
      let needed = Math.max(20, Math.round(removedGrams || targets.dailyFoodGrams / Math.max(1, dog.mealsPerDay || 2)));
      const fallbackCategories: IngredientCategory[] = ['MUSCLE_MEAT', 'OILY_FISH', 'RAW_MEATY_BONE'];
      let replacementIdx = 0;

      for (const cat of fallbackCategories) {
        if (needed <= 0) {
          break;
        }
        const picks = pickStockItemsForCategory(
          cat,
          needed,
          virtualStockGrams,
          safeLotsFefo,
          ctx,
          monoproteinSource,
          dayRotationTable,
          meal.plannedDate,
        );
        for (const picked of picks) {
          const verdict = checkEligibility(picked.refKind, picked.refId, restrictions, ctx);
          if (!verdict.canAutoPlan) {
            continue;
          }
          replacementIdx += 1;
          safeExistingItems.push({
            id: `${meal.id}-opt-${replacementIdx}`,
            refKind: picked.refKind,
            refId: picked.refId,
            label: picked.label,
            grams: picked.grams,
            eligibilityAtPlanTime: verdict.status,
          });
          needed = Math.max(0, needed - picked.grams);
        }
      }
    }

    optimizedMeals.push({
      ...meal,
      items: safeExistingItems,
      needsReview: false,
      reviewReason: null,
    });
  }

  return optimizedMeals;
}

// We total every safe ingredient needed for a plan, subtract suitable home stock, and leave manual pricing optional.
export function generateShoppingListFromPlan(
  meals: PlannedMeal[],
  stockLots: StockLot[],
  restrictions: DogRestriction[],
  ctx: EligibilityCatalogContext,
  shoppingListId: string,
  householdId: string,
  activeReservations: StockReservation[] = [],
  referenceDateIso?: string,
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

  // Sum unexpired, unreserved, suitable household stock per underlying reference so we only buy the actual shortfall.
  const refDay = (referenceDateIso ?? meals[0]?.plannedDate ?? '').slice(0, 10);
  const inStockByKey = new Map<string, number>();
  for (const lot of stockLots) {
    if (lot.remainingGrams <= 0) {
      continue;
    }
    if (refDay && lot.expiresAt.slice(0, 10) < refDay) {
      continue;
    }
    const verdict = checkEligibility('STOCK_LOT', lot.id, restrictions, ctx);
    if (!verdict.canAutoPlan) {
      continue;
    }
    const available = computeAvailableStockGrams(lot, activeReservations);
    if (available <= 0) {
      continue;
    }
    const key = `${lot.refKind}:${lot.refId}`;
    inStockByKey.set(key, (inStockByKey.get(key) ?? 0) + available);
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
