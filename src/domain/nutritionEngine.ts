// We add up exact Layer 1 nutrients across meals and multi-day periods while never hiding missing data as zero.
import { ALL_NUTRIENT_KEYS } from '../data/nutrients';
import type {
  AllergenGroupKey,
  DogNutritionalTargets,
  FeedingSnapshot,
  FoodReferenceKind,
  FunctionalTagKey,
  NutrientKey,
  NutrientProfilePer100g,
} from '../types/domain';
import type { EligibilityCatalogContext } from './eligibilityEngine';

export interface NutrientAggregateEntry {
  key: NutrientKey;
  knownTotal: number;
  hasUnknownSources: boolean;
  isCompletelyUnknown: boolean;
  unknownContributorCount: number;
  unknownContributors: string[];
}

export interface MealOmega3Breakdown {
  epaMg: number | null;
  dhaMg: number | null;
  epaPlusDhaMg: number | null;
  epaToDhaRatio: number | null;
  totalOmega3Mg: number | null;
  hasUnknownSources: boolean;
}

export interface MealNutritionSummary {
  totalGrams: number;
  nutrients: Record<NutrientKey, NutrientAggregateEntry>;
  caToPRatio: number | null;
  omega3Breakdown: MealOmega3Breakdown;
  functionalTags: FunctionalTagKey[];
}

export type NutrientBalanceStatus = 'DEFICIENT' | 'OPTIMAL' | 'EXCESS' | 'UNKNOWN';

export interface PeriodOmega3Breakdown {
  epaDailyMg: number | null;
  dhaDailyMg: number | null;
  epaPlusDhaDailyMg: number | null;
  epaToDhaRatio: number | null;
  totalOmega3DailyMg: number | null;
  targetMinEpaDhaMg: number | null;
  targetRecommendedEpaDhaMg: number | null;
  status: NutrientBalanceStatus;
  hasUnknownSources: boolean;
}

export interface PeriodNutrientEvaluation {
  key: NutrientKey;
  dailyAverageKnown: number | null;
  targetMin: number | null;
  targetRecommended: number | null;
  targetSafeMax: number | null;
  coveragePercent: number | null;
  hasUnknownSources: boolean;
  isCompletelyUnknown: boolean;
  status: NutrientBalanceStatus;
}

export interface PeriodNutritionBalance {
  daysCount: number;
  dailyAverageGrams: number;
  caToPRatio: number | null;
  caToPRatioStatus: NutrientBalanceStatus;
  omega3Breakdown: PeriodOmega3Breakdown;
  nutrients: Record<NutrientKey, PeriodNutrientEvaluation>;
  deficientKeys: NutrientKey[];
  excessKeys: NutrientKey[];
  unknownKeys: NutrientKey[];
}

export interface DatedMealNutrition {
  capturedAt: string;
  summary: MealNutritionSummary;
}

export interface RollingWindowNutritionReport {
  windowDays: number;
  mealsInWindowCount: number;
  balance: PeriodNutritionBalance;
}

export interface QuantifiedFoodLine {
  refKind: FoodReferenceKind;
  refId: string;
  grams: number;
}

// We unpack any recipe, commercial product, or stock lot into flat nutrient sheets with exact weights.
interface ResolvedLeafContribution {
  label: string;
  grams: number;
  nutrientsPer100g: NutrientProfilePer100g | null;
  functionalTags: FunctionalTagKey[];
}

function resolveToLeaves(
  refKind: FoodReferenceKind,
  refId: string,
  grams: number,
  ctx: EligibilityCatalogContext,
  visited: Set<string>,
  out: ResolvedLeafContribution[],
): void {
  if (grams <= 0) {
    return;
  }
  const visitKey = `${refKind}:${refId}`;
  if (visited.has(visitKey)) {
    return;
  }
  const nextVisited = new Set(visited);
  nextVisited.add(visitKey);

  if (refKind === 'INGREDIENT') {
    const ing = ctx.ingredientsById[refId];
    out.push({
      label: ing?.nameEn ?? refId,
      grams,
      nutrientsPer100g: ing?.nutrientsPer100g ?? null,
      functionalTags: ing?.functionalTags ?? [],
    });
    return;
  }

  if (refKind === 'CATALOG_ITEM') {
    const item = ctx.catalogItemsById[refId];
    const comp = item ? ctx.compositionVersionsById[item.activeCompositionVersionId] : undefined;
    out.push({
      label: item ? `${item.brand} ${item.nameEn}` : refId,
      grams,
      nutrientsPer100g: comp?.nutrientsPer100g ?? null,
      functionalTags: comp?.functionalTags ?? [],
    });
    return;
  }

  if (refKind === 'RECIPE_VERSION') {
    const rv = ctx.recipeVersionsById[refId];
    if (!rv || rv.yieldGrams <= 0 || rv.lines.length === 0) {
      out.push({ label: refId, grams, nutrientsPer100g: null, functionalTags: [] });
      return;
    }
    // We scale each ingredient by the batch yield ratio so moisture loss or water additions stay accurate.
    const portionShare = grams / rv.yieldGrams;
    for (const line of rv.lines) {
      resolveToLeaves(line.refKind, line.refId, line.grams * portionShare, ctx, nextVisited, out);
    }
    return;
  }

  if (refKind === 'STOCK_LOT') {
    const lot = ctx.stockLotsById[refId];
    if (!lot) {
      out.push({ label: refId, grams, nutrientsPer100g: null, functionalTags: [] });
      return;
    }
    resolveToLeaves(lot.refKind, lot.refId, grams, ctx, nextVisited, out);
  }
}

function round(val: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(val * factor) / factor;
}

// We combine every piece in a meal while keeping track of which items lacked measurements for each nutrient.
export function aggregateMealNutrients(
  lines: QuantifiedFoodLine[],
  ctx: EligibilityCatalogContext,
): MealNutritionSummary {
  const leaves: ResolvedLeafContribution[] = [];
  for (const line of lines) {
    resolveToLeaves(line.refKind, line.refId, line.grams, ctx, new Set<string>(), leaves);
  }

  const totalGrams = round(
    leaves.reduce((acc, leaf) => acc + leaf.grams, 0),
    2,
  );
  const tagSet = new Set<FunctionalTagKey>();
  for (const leaf of leaves) {
    for (const tag of leaf.functionalTags) {
      tagSet.add(tag);
    }
  }

  const nutrients = {} as Record<NutrientKey, NutrientAggregateEntry>;
  for (const key of ALL_NUTRIENT_KEYS) {
    let knownTotal = 0;
    let knownContributors = 0;
    const unknownContributors: string[] = [];

    for (const leaf of leaves) {
      const per100 = leaf.nutrientsPer100g ? leaf.nutrientsPer100g[key] : null;
      if (per100 === null || per100 === undefined) {
        unknownContributors.push(leaf.label);
      } else {
        knownTotal += (per100 * leaf.grams) / 100;
        knownContributors += 1;
      }
    }

    nutrients[key] = {
      key,
      knownTotal: round(knownTotal, 3),
      hasUnknownSources: unknownContributors.length > 0,
      isCompletelyUnknown: leaves.length > 0 && knownContributors === 0,
      unknownContributorCount: unknownContributors.length,
      unknownContributors,
    };
  }

  // Calcium-to-Phosphorus ratio is only meaningful when both minerals have known readings and phosphorus is positive.
  const caEntry = nutrients.ca_g;
  const pEntry = nutrients.p_g;
  const caToPRatio =
    !caEntry.isCompletelyUnknown && !pEntry.isCompletelyUnknown && pEntry.knownTotal > 0
      ? round(caEntry.knownTotal / pEntry.knownTotal, 2)
      : null;

  // We isolate marine EPA and DHA from general Omega-3 so plant ALA never masks a marine fatty-acid shortfall.
  const epaEntry = nutrients.epa_mg;
  const dhaEntry = nutrients.dha_mg;
  const omega3Entry = nutrients.omega_3_mg;
  const epaMg = epaEntry.isCompletelyUnknown ? null : round(epaEntry.knownTotal, 2);
  const dhaMg = dhaEntry.isCompletelyUnknown ? null : round(dhaEntry.knownTotal, 2);
  const epaPlusDhaMg =
    epaMg !== null || dhaMg !== null ? round((epaMg ?? 0) + (dhaMg ?? 0), 2) : null;
  const epaToDhaRatio =
    epaMg !== null && dhaMg !== null && dhaMg > 0 ? round(epaMg / dhaMg, 2) : null;

  return {
    totalGrams,
    nutrients,
    caToPRatio,
    omega3Breakdown: {
      epaMg,
      dhaMg,
      epaPlusDhaMg,
      epaToDhaRatio,
      totalOmega3Mg: omega3Entry.isCompletelyUnknown ? null : round(omega3Entry.knownTotal, 2),
      hasUnknownSources: epaEntry.hasUnknownSources || dhaEntry.hasUnknownSources,
    },
    functionalTags: Array.from(tagSet),
  };
}

// We compare daily, weekly, or monthly totals against the dog's personal target windows to spot deficits or excesses.
export function evaluatePeriodNutritionBalance(
  mealSummaries: MealNutritionSummary[],
  targets: DogNutritionalTargets,
  daysCount: number,
): PeriodNutritionBalance {
  const safeDays = Math.max(1, daysCount);
  const totalGrams = mealSummaries.reduce((sum, m) => sum + m.totalGrams, 0);
  const nutrients = {} as Record<NutrientKey, PeriodNutrientEvaluation>;
  const deficientKeys: NutrientKey[] = [];
  const excessKeys: NutrientKey[] = [];
  const unknownKeys: NutrientKey[] = [];

  for (const key of ALL_NUTRIENT_KEYS) {
    const target = targets.nutrients[key];
    let totalKnown = 0;
    let hasKnownMeal = false;
    let hasUnknownSources = false;

    for (const meal of mealSummaries) {
      const entry = meal.nutrients[key];
      if (!entry.isCompletelyUnknown && meal.totalGrams > 0) {
        totalKnown += entry.knownTotal;
        hasKnownMeal = true;
      }
      if (entry.hasUnknownSources) {
        hasUnknownSources = true;
      }
    }

    const isCompletelyUnknown = mealSummaries.length === 0 || !hasKnownMeal;
    const dailyAverageKnown = isCompletelyUnknown ? null : round(totalKnown / safeDays, 3);

    let status: NutrientBalanceStatus = 'OPTIMAL';
    if (isCompletelyUnknown) {
      status = 'UNKNOWN';
      unknownKeys.push(key);
    } else if (target.safeMax !== null && dailyAverageKnown! > target.safeMax) {
      status = 'EXCESS';
      excessKeys.push(key);
    } else if (target.min !== null && dailyAverageKnown! < target.min) {
      status = 'DEFICIENT';
      deficientKeys.push(key);
    }

    const referenceGoal = target.recommended ?? target.min;
    const coveragePercent =
      dailyAverageKnown !== null && referenceGoal !== null && referenceGoal > 0
        ? Math.round((dailyAverageKnown / referenceGoal) * 100)
        : null;

    nutrients[key] = {
      key,
      dailyAverageKnown,
      targetMin: target.min,
      targetRecommended: target.recommended,
      targetSafeMax: target.safeMax,
      coveragePercent,
      hasUnknownSources,
      isCompletelyUnknown,
      status,
    };
  }

  const avgCa = nutrients.ca_g.dailyAverageKnown;
  const avgP = nutrients.p_g.dailyAverageKnown;
  const caToPRatio =
    avgCa !== null && avgP !== null && avgP > 0 ? round(avgCa / avgP, 2) : null;

  let caToPRatioStatus: NutrientBalanceStatus = 'UNKNOWN';
  if (caToPRatio !== null) {
    if (caToPRatio < targets.caToPRatioMin) {
      caToPRatioStatus = 'DEFICIENT';
    } else if (caToPRatio > targets.caToPRatioMax) {
      caToPRatioStatus = 'EXCESS';
    } else {
      caToPRatioStatus = 'OPTIMAL';
    }
  }

  // We evaluate daily EPA and DHA averages separately and combined against FEDIAF marine Omega-3 benchmarks.
  const epaDailyMg = nutrients.epa_mg.dailyAverageKnown;
  const dhaDailyMg = nutrients.dha_mg.dailyAverageKnown;
  const epaPlusDhaDailyMg =
    epaDailyMg !== null || dhaDailyMg !== null
      ? round((epaDailyMg ?? 0) + (dhaDailyMg ?? 0), 2)
      : null;
  const epaToDhaRatio =
    epaDailyMg !== null && dhaDailyMg !== null && dhaDailyMg > 0
      ? round(epaDailyMg / dhaDailyMg, 2)
      : null;
  const targetMinEpaDhaMg = targets.nutrients.omega_3_mg.min;
  const targetRecommendedEpaDhaMg = targets.nutrients.omega_3_mg.recommended;
  const targetSafeMaxEpaDhaMg = targets.nutrients.omega_3_mg.safeMax;

  let omega3Status: NutrientBalanceStatus = 'UNKNOWN';
  if (epaPlusDhaDailyMg !== null) {
    if (targetSafeMaxEpaDhaMg !== null && epaPlusDhaDailyMg > targetSafeMaxEpaDhaMg) {
      omega3Status = 'EXCESS';
    } else if (targetMinEpaDhaMg !== null && epaPlusDhaDailyMg < targetMinEpaDhaMg) {
      omega3Status = 'DEFICIENT';
    } else {
      omega3Status = 'OPTIMAL';
    }
  }

  return {
    daysCount: safeDays,
    dailyAverageGrams: round(totalGrams / safeDays, 1),
    caToPRatio,
    caToPRatioStatus,
    omega3Breakdown: {
      epaDailyMg,
      dhaDailyMg,
      epaPlusDhaDailyMg,
      epaToDhaRatio,
      totalOmega3DailyMg: nutrients.omega_3_mg.dailyAverageKnown,
      targetMinEpaDhaMg,
      targetRecommendedEpaDhaMg,
      status: omega3Status,
      hasUnknownSources:
        nutrients.epa_mg.hasUnknownSources || nutrients.dha_mg.hasUnknownSources,
    },
    nutrients,
    deficientKeys,
    excessKeys,
    unknownKeys,
  };
}

// We filter dated meals into a rolling calendar window and compute exact Ca:P and EPA/DHA averages for that span.
export function evaluateRollingWindowNutrition(
  datedMeals: DatedMealNutrition[],
  targets: DogNutritionalTargets,
  windowDays: number,
  referenceNowIso: string = new Date().toISOString(),
): RollingWindowNutritionReport {
  const safeDays = Math.max(1, Math.round(windowDays));
  const nowMs = new Date(referenceNowIso).getTime();
  const cutoffMs = nowMs - safeDays * 24 * 60 * 60 * 1000;

  const inWindow = datedMeals.filter((entry) => {
    const t = new Date(entry.capturedAt).getTime();
    return Number.isFinite(t) && t >= cutoffMs && t <= nowMs;
  });

  return {
    windowDays: safeDays,
    mealsInWindowCount: inWindow.length,
    balance: evaluatePeriodNutritionBalance(
      inWindow.map((entry) => entry.summary),
      targets,
      safeDays,
    ),
  };
}

// We rebuild a meal nutrition sheet straight from a frozen snapshot so later recipe or label edits never change history.
export function snapshotToMealNutritionSummary(snapshot: FeedingSnapshot): MealNutritionSummary {
  const unknownSet = new Set<NutrientKey>(snapshot.nutrientsUnknownKeys ?? []);
  const completelyUnknownSet = new Set<NutrientKey>(snapshot.nutrientsCompletelyUnknownKeys ?? []);
  const nutrients = {} as Record<NutrientKey, NutrientAggregateEntry>;

  for (const key of ALL_NUTRIENT_KEYS) {
    const rawKnown = snapshot.nutrientsKnownTotal?.[key];
    const missingFromLegacySnap = rawKnown === undefined || rawKnown === null;
    const isCompletelyUnknown =
      completelyUnknownSet.has(key) || (snapshot.totalGrams > 0 && missingFromLegacySnap);
    const hasUnknownSources = unknownSet.has(key) || isCompletelyUnknown;

    nutrients[key] = {
      key,
      knownTotal: isCompletelyUnknown ? 0 : round(rawKnown, 3),
      hasUnknownSources,
      isCompletelyUnknown,
      unknownContributorCount: hasUnknownSources ? 1 : 0,
      unknownContributors: [],
    };
  }

  const caEntry = nutrients.ca_g;
  const pEntry = nutrients.p_g;
  const derivedCaToP =
    !caEntry.isCompletelyUnknown && !pEntry.isCompletelyUnknown && pEntry.knownTotal > 0
      ? round(caEntry.knownTotal / pEntry.knownTotal, 2)
      : null;
  const caToPRatio = snapshot.caToPRatio !== undefined ? snapshot.caToPRatio : derivedCaToP;

  const epaEntry = nutrients.epa_mg;
  const dhaEntry = nutrients.dha_mg;
  const omega3Entry = nutrients.omega_3_mg;
  const epaMg = epaEntry.isCompletelyUnknown ? null : round(epaEntry.knownTotal, 2);
  const dhaMg = dhaEntry.isCompletelyUnknown ? null : round(dhaEntry.knownTotal, 2);
  const epaPlusDhaMg =
    epaMg !== null || dhaMg !== null ? round((epaMg ?? 0) + (dhaMg ?? 0), 2) : null;
  const epaToDhaRatio =
    epaMg !== null && dhaMg !== null && dhaMg > 0 ? round(epaMg / dhaMg, 2) : null;

  return {
    totalGrams: snapshot.totalGrams,
    nutrients,
    caToPRatio,
    omega3Breakdown: {
      epaMg,
      dhaMg,
      epaPlusDhaMg,
      epaToDhaRatio,
      totalOmega3Mg: omega3Entry.isCompletelyUnknown ? null : round(omega3Entry.knownTotal, 2),
      hasUnknownSources: epaEntry.hasUnknownSources || dhaEntry.hasUnknownSources,
    },
    functionalTags: [...(snapshot.functionalTagsPresent ?? [])],
  };
}

const ANIMAL_PROTEIN_GROUPS: Set<AllergenGroupKey> = new Set([
  'CHICKEN',
  'TURKEY',
  'DUCK',
  'OSTRICH',
  'BEEF',
  'PORK',
  'LAMB',
  'VENISON',
  'RABBIT',
  'FISH',
  'SHELLFISH',
  'EGGS',
  'DAIRY',
]);

// We trace every served portion to record which animal proteins and exact recipe/product versions went into the bowl.
export function extractMealProvenance(
  lines: QuantifiedFoodLine[],
  ctx: EligibilityCatalogContext,
): {
  proteinGramsByGroup: Partial<Record<AllergenGroupKey, number>>;
  recipeVersionIds: string[];
  compositionVersionIds: string[];
} {
  const proteinGramsByGroup: Partial<Record<AllergenGroupKey, number>> = {};
  const recipeVersionSet = new Set<string>();
  const compositionVersionSet = new Set<string>();

  const walk = (
    refKind: FoodReferenceKind,
    refId: string,
    grams: number,
    visited: Set<string>,
  ): void => {
    if (grams <= 0) {
      return;
    }
    const visitKey = `${refKind}:${refId}`;
    if (visited.has(visitKey)) {
      return;
    }
    const nextVisited = new Set(visited);
    nextVisited.add(visitKey);

    if (refKind === 'INGREDIENT') {
      const ing = ctx.ingredientsById[refId];
      if (!ing) {
        return;
      }
      // Prefer specific species tags over the broad POULTRY umbrella so chicken/turkey/duck are counted accurately.
      const specificGroups = ing.allergenGroups.filter((g) => ANIMAL_PROTEIN_GROUPS.has(g));
      const targetGroups =
        specificGroups.length > 0
          ? specificGroups
          : ing.allergenGroups.filter((g) => g === 'POULTRY');
      if (targetGroups.length > 0) {
        const share = grams / targetGroups.length;
        for (const group of targetGroups) {
          proteinGramsByGroup[group] = round((proteinGramsByGroup[group] ?? 0) + share, 2);
        }
      }
      return;
    }

    if (refKind === 'CATALOG_ITEM') {
      const item = ctx.catalogItemsById[refId];
      if (!item) {
        return;
      }
      const comp = ctx.compositionVersionsById[item.activeCompositionVersionId];
      if (comp) {
        compositionVersionSet.add(comp.id);
        const mappedLines = comp.lines.filter((l) => l.ingredientId !== null);
        const totalPct = mappedLines.reduce((acc, l) => acc + (l.percentage ?? 0), 0);
        for (const line of mappedLines) {
          const shareGrams =
            line.percentage !== null && totalPct > 0
              ? (grams * line.percentage) / totalPct
              : grams / Math.max(1, mappedLines.length);
          walk('INGREDIENT', line.ingredientId!, shareGrams, nextVisited);
        }
      }
      return;
    }

    if (refKind === 'RECIPE_VERSION') {
      const rv = ctx.recipeVersionsById[refId];
      if (!rv || rv.yieldGrams <= 0) {
        return;
      }
      recipeVersionSet.add(rv.id);
      const scale = grams / rv.yieldGrams;
      for (const line of rv.lines) {
        walk(line.refKind, line.refId, line.grams * scale, nextVisited);
      }
      return;
    }

    if (refKind === 'STOCK_LOT') {
      const lot = ctx.stockLotsById[refId];
      if (!lot) {
        return;
      }
      walk(lot.refKind, lot.refId, grams, nextVisited);
    }
  };

  for (const line of lines) {
    walk(line.refKind, line.refId, line.grams, new Set<string>());
  }

  return {
    proteinGramsByGroup,
    recipeVersionIds: Array.from(recipeVersionSet).sort(),
    compositionVersionIds: Array.from(compositionVersionSet).sort(),
  };
}
