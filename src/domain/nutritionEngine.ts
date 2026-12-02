// We add up exact Layer 1 nutrients across meals and multi-day periods while never hiding missing data as zero.
import { ALL_NUTRIENT_KEYS } from '../data/nutrients';
import type {
  DogNutritionalTargets,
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

export interface MealNutritionSummary {
  totalGrams: number;
  nutrients: Record<NutrientKey, NutrientAggregateEntry>;
  caToPRatio: number | null;
  functionalTags: FunctionalTagKey[];
}

export type NutrientBalanceStatus = 'DEFICIENT' | 'OPTIMAL' | 'EXCESS' | 'UNKNOWN';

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
  nutrients: Record<NutrientKey, PeriodNutrientEvaluation>;
  deficientKeys: NutrientKey[];
  excessKeys: NutrientKey[];
  unknownKeys: NutrientKey[];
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

  return {
    totalGrams,
    nutrients,
    caToPRatio,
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

  return {
    daysCount: safeDays,
    dailyAverageGrams: round(totalGrams / safeDays, 1),
    caToPRatio,
    caToPRatioStatus,
    nutrients,
    deficientKeys,
    excessKeys,
    unknownKeys,
  };
}
