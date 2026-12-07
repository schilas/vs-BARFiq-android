// We gently steer dogs away from eating the exact same meat day after day by adding decay scores to foods served in the last 1 to 5 days.
// Every score comes from simple calendar math with zero randomness so identical feeding histories always pick the same fresh variety.
import type {
  AllergenGroupKey,
  FeedingSnapshot,
  FoodReferenceKind,
  Ingredient,
  PlannedMeal,
} from '../types/domain';
import type { EligibilityCatalogContext } from './eligibilityEngine';

export const ROTATION_WINDOW_DAYS = 5;

export interface RotationPenaltyTable {
  targetDate: string;
  ingredientPenaltyById: Record<string, number>;
  proteinPenaltyByGroup: Partial<Record<AllergenGroupKey, number>>;
  penalizedProteins: AllergenGroupKey[];
}

const ANIMAL_ROTATION_GROUPS: Set<AllergenGroupKey> = new Set([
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
]);

// We measure whole calendar days between two YYYY-MM-DD stamps so recent meals get stronger cooldown scores.
function diffCalendarDays(targetDateIso: string, pastDateIso: string): number {
  const targetMs = Date.parse(`${targetDateIso.slice(0, 10)}T00:00:00Z`);
  const pastMs = Date.parse(`${pastDateIso.slice(0, 10)}T00:00:00Z`);
  if (!Number.isFinite(targetMs) || !Number.isFinite(pastMs)) {
    return -1;
  }
  return Math.floor((targetMs - pastMs) / (24 * 60 * 60 * 1000));
}

// We assign stronger cooldown weights to yesterday's foods and let the score fade cleanly to zero after five days.
function recencyDecayWeights(daysAgo: number): { ingredientWeight: number; proteinWeight: number } | null {
  if (daysAgo < 0 || daysAgo > ROTATION_WINDOW_DAYS) {
    return null;
  }
  if (daysAgo === 0) {
    return { ingredientWeight: 6.0, proteinWeight: 3.5 };
  }
  const remaining = ROTATION_WINDOW_DAYS + 1 - daysAgo; // 1d -> 5, 2d -> 4, ..., 5d -> 1
  return {
    ingredientWeight: remaining,
    proteinWeight: Math.round(remaining * 0.6 * 100) / 100,
  };
}

// We open any recipe, commercial mix, or freezer pack down to its raw ingredients so hidden repeats are spotted too.
function collectUnderlyingIngredientIds(
  refKind: FoodReferenceKind,
  refId: string,
  ctx: EligibilityCatalogContext,
  visited: Set<string>,
  out: string[],
): void {
  const visitKey = `${refKind}:${refId}`;
  if (visited.has(visitKey)) {
    return;
  }
  const nextVisited = new Set(visited);
  nextVisited.add(visitKey);

  if (refKind === 'INGREDIENT') {
    if (ctx.ingredientsById[refId]) {
      out.push(refId);
    }
    return;
  }

  if (refKind === 'STOCK_LOT') {
    const lot = ctx.stockLotsById[refId];
    if (lot) {
      collectUnderlyingIngredientIds(lot.refKind, lot.refId, ctx, nextVisited, out);
    }
    return;
  }

  if (refKind === 'RECIPE_VERSION') {
    const rv = ctx.recipeVersionsById[refId];
    if (rv) {
      for (const line of rv.lines) {
        collectUnderlyingIngredientIds(line.refKind, line.refId, ctx, nextVisited, out);
      }
    }
    return;
  }

  if (refKind === 'CATALOG_ITEM') {
    const item = ctx.catalogItemsById[refId];
    const comp = item ? ctx.compositionVersionsById[item.activeCompositionVersionId] : undefined;
    if (comp) {
      for (const line of comp.lines) {
        if (line.ingredientId) {
          collectUnderlyingIngredientIds('INGREDIENT', line.ingredientId, ctx, nextVisited, out);
        }
      }
    }
  }
}

// We read immutable feeding logs plus already planned earlier days to score cooldown weights for the upcoming day.
export function buildRotationPenalties(
  recentSnapshots: FeedingSnapshot[],
  plannedMealsSoFar: PlannedMeal[],
  targetDateIso: string,
  ctx: EligibilityCatalogContext,
): RotationPenaltyTable {
  const ingredientPenaltyById: Record<string, number> = {};
  const proteinPenaltyByGroup: Partial<Record<AllergenGroupKey, number>> = {};

  const applyDatedRef = (dateIso: string, refKind: FoodReferenceKind, refId: string): void => {
    const daysAgo = diffCalendarDays(targetDateIso, dateIso);
    const weights = recencyDecayWeights(daysAgo);
    if (!weights) {
      return;
    }

    const ingredientIds: string[] = [];
    collectUnderlyingIngredientIds(refKind, refId, ctx, new Set<string>(), ingredientIds);

    for (const ingId of ingredientIds) {
      ingredientPenaltyById[ingId] =
        Math.round(((ingredientPenaltyById[ingId] ?? 0) + weights.ingredientWeight) * 100) / 100;

      const ing = ctx.ingredientsById[ingId];
      if (!ing) {
        continue;
      }
      for (const group of ing.allergenGroups) {
        if (!ANIMAL_ROTATION_GROUPS.has(group)) {
          continue;
        }
        proteinPenaltyByGroup[group] =
          Math.round(((proteinPenaltyByGroup[group] ?? 0) + weights.proteinWeight) * 100) / 100;
      }
    }
  };

  for (const snap of recentSnapshots) {
    for (const item of snap.frozenItems) {
      applyDatedRef(snap.capturedAt, item.refKind, item.refId);
    }
  }

  for (const meal of plannedMealsSoFar) {
    for (const item of meal.items) {
      applyDatedRef(meal.plannedDate, item.refKind, item.refId);
    }
  }

  const penalizedProteins = (Object.keys(proteinPenaltyByGroup) as AllergenGroupKey[]).sort((a, b) => {
    const diff = (proteinPenaltyByGroup[b] ?? 0) - (proteinPenaltyByGroup[a] ?? 0);
    return diff !== 0 ? diff : a.localeCompare(b);
  });

  return {
    targetDate: targetDateIso.slice(0, 10),
    ingredientPenaltyById,
    proteinPenaltyByGroup,
    penalizedProteins,
  };
}

// We combine an ingredient's direct cooldown score with its animal protein family score into one clear number.
export function scoreIngredientRotationPenalty(
  ingredient: Ingredient,
  table: RotationPenaltyTable,
): number {
  const direct = table.ingredientPenaltyById[ingredient.id] ?? 0;
  let proteinPeak = 0;
  for (const group of ingredient.allergenGroups) {
    if (!ANIMAL_ROTATION_GROUPS.has(group)) {
      continue;
    }
    const groupScore = table.proteinPenaltyByGroup[group] ?? 0;
    if (groupScore > proteinPeak) {
      proteinPeak = groupScore;
    }
  }
  return Math.round((direct + proteinPeak) * 100) / 100;
}

// We line up safe food candidates from freshest variety (lowest cooldown) to most recently served (highest cooldown).
export function rankCandidatesByRotation(
  candidates: Ingredient[],
  table: RotationPenaltyTable,
): Ingredient[] {
  return [...candidates].sort((a, b) => {
    const scoreDiff =
      scoreIngredientRotationPenalty(a, table) - scoreIngredientRotationPenalty(b, table);
    if (scoreDiff !== 0) {
      return scoreDiff;
    }
    return a.id.localeCompare(b.id);
  });
}
