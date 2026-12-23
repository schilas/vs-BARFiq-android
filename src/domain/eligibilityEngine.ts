// We protect every dog by recursively opening every mix, recipe, sub-recipe, and freezer batch down to raw ingredients.
// Hard bans and incomplete labels block automatic planning immediately so no hidden allergen slips through.
import {
  ELIGIBILITY_ENGINE_VERSION,
  type AllergenGroupKey,
  type CatalogItem,
  type DogRestriction,
  type EligibilityConflict,
  type EligibilityResult,
  type EligibilityStatus,
  type FoodReferenceKind,
  type Ingredient,
  type MealPlan,
  type PlannedMeal,
  type ProductCompositionVersion,
  type RecipeVersion,
  type RestrictionType,
  type StockLot,
} from '../types/domain';

export interface EligibilityCatalogContext {
  ingredientsById: Record<string, Ingredient>;
  catalogItemsById: Record<string, CatalogItem>;
  compositionVersionsById: Record<string, ProductCompositionVersion>;
  recipeVersionsById: Record<string, RecipeVersion>;
  stockLotsById: Record<string, StockLot>;
}

// We keep a strict watchlist of vague label phrases that hide true animal sources.
const GENERIC_DERIVATIVE_PATTERNS: RegExp[] = [
  /animal\s+deriv/i,
  /meat\s+and\s+animal/i,
  /by-?products?/i,
  /zivocisn[ey]\s+deriv/i,
  /vyrobky\s+zivocisneho\s+puvodu/i,
  /vedlejsi\s+produkty/i,
];

const GENERIC_DECLARATION_PATTERNS: RegExp[] = [
  ...GENERIC_DERIVATIVE_PATTERNS,
  /neurcen/i,
  /unspecified/i,
];

export type CannotVerifyReasonCode =
  | 'MISSING_COMPOSITION_LINES'
  | 'GENERIC_DERIVATIVES'
  | 'UNSPECIFIED_SPECIES'
  | 'UNMAPPED_INGREDIENT'
  | 'INCOMPLETE_RATIOS';

const HARD_RESTRICTION_TYPES: Set<RestrictionType> = new Set([
  'CONFIRMED_ALLERGY',
  'SUSPECTED_ALLERGY',
  'INTOLERANCE',
  'VET_DIET_BAN',
]);

// We detect vague label wording like "animal derivatives" even if someone forgot to tick the warning checkbox.
export function hasGenericLabelText(labelText: string): boolean {
  const normalized = labelText
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
  return GENERIC_DECLARATION_PATTERNS.some((pattern) => pattern.test(normalized));
}

function isHardRestriction(restriction: DogRestriction): boolean {
  return HARD_RESTRICTION_TYPES.has(restriction.restrictionType);
}

// We check a single raw ingredient against every active allergy, intolerance, or preference rule.
function evaluateIngredient(
  ingredient: Ingredient,
  restrictions: DogRestriction[],
  path: string[],
  conflicts: EligibilityConflict[],
): void {
  const nextPath = [...path, ingredient.nameEn];
  const groupSet = new Set<AllergenGroupKey>(ingredient.allergenGroups);

  for (const restriction of restrictions) {
    const matchedDirect =
      restriction.targetKind === 'INGREDIENT' && restriction.ingredientId === ingredient.id;
    const matchedGroup =
      restriction.targetKind === 'ALLERGEN_GROUP' &&
      restriction.allergenGroup !== null &&
      groupSet.has(restriction.allergenGroup);

    if (!matchedDirect && !matchedGroup) {
      continue;
    }

    if (isHardRestriction(restriction)) {
      conflicts.push({
        status: 'FORBIDDEN',
        reasonCode: matchedDirect ? 'DIRECT_INGREDIENT_BAN' : 'ALLERGEN_GROUP_BAN',
        restrictionType: restriction.restrictionType,
        matchedLabel: ingredient.nameEn,
        tracePath: nextPath,
      });
    } else {
      conflicts.push({
        status: 'PREFERENCE_ONLY',
        reasonCode: 'PREFERENCE_AVOID',
        restrictionType: restriction.restrictionType,
        matchedLabel: ingredient.nameEn,
        tracePath: nextPath,
      });
    }
  }
}

// We walk down every branch of a food item with a safety badge against circular recipe references.
function inspectNode(
  refKind: FoodReferenceKind,
  refId: string,
  restrictions: DogRestriction[],
  ctx: EligibilityCatalogContext,
  path: string[],
  visited: Set<string>,
  conflicts: EligibilityConflict[],
): void {
  const visitKey = `${refKind}:${refId}`;
  if (visited.has(visitKey)) {
    return;
  }
  const nextVisited = new Set(visited);
  nextVisited.add(visitKey);

  if (refKind === 'INGREDIENT') {
    const ingredient = ctx.ingredientsById[refId];
    if (!ingredient) {
      conflicts.push({
        status: 'CANNOT_VERIFY',
        reasonCode: 'UNMAPPED_INGREDIENT',
        restrictionType: null,
        matchedLabel: refId,
        tracePath: [...path, refId],
      });
      return;
    }
    evaluateIngredient(ingredient, restrictions, path, conflicts);
    return;
  }

  if (refKind === 'CATALOG_ITEM') {
    const item = ctx.catalogItemsById[refId];
    if (!item) {
      conflicts.push({
        status: 'CANNOT_VERIFY',
        reasonCode: 'INCOMPLETE_COMPOSITION',
        restrictionType: null,
        matchedLabel: refId,
        tracePath: [...path, refId],
      });
      return;
    }

    const itemPath = [...path, `${item.brand} ${item.nameEn}`];
    const comp = ctx.compositionVersionsById[item.activeCompositionVersionId];

    // If the item is flagged unverifiable or its composition sheet is missing, incomplete, or empty, we cannot verify safety.
    if (item.isUnverifiable || !comp || !comp.isCompositionComplete || comp.lines.length === 0) {
      conflicts.push({
        status: 'CANNOT_VERIFY',
        reasonCode: 'INCOMPLETE_COMPOSITION',
        restrictionType: null,
        matchedLabel: item.nameEn,
        tracePath: itemPath,
      });
    }

    if (!comp) {
      return;
    }

    for (const line of comp.lines) {
      if (line.hasGenericDeclaration || hasGenericLabelText(line.rawLabelText)) {
        conflicts.push({
          status: 'CANNOT_VERIFY',
          reasonCode: 'GENERIC_DECLARATION',
          restrictionType: null,
          matchedLabel: line.rawLabelText,
          tracePath: [...itemPath, line.rawLabelText],
        });
      }

      if (line.ingredientId) {
        inspectNode(
          'INGREDIENT',
          line.ingredientId,
          restrictions,
          ctx,
          itemPath,
          nextVisited,
          conflicts,
        );
      } else {
        conflicts.push({
          status: 'CANNOT_VERIFY',
          reasonCode: 'UNMAPPED_INGREDIENT',
          restrictionType: null,
          matchedLabel: line.rawLabelText,
          tracePath: [...itemPath, line.rawLabelText],
        });
      }
    }
    return;
  }

  if (refKind === 'RECIPE_VERSION') {
    const recipeVersion = ctx.recipeVersionsById[refId];
    if (!recipeVersion || recipeVersion.lines.length === 0) {
      conflicts.push({
        status: 'CANNOT_VERIFY',
        reasonCode: 'INCOMPLETE_COMPOSITION',
        restrictionType: null,
        matchedLabel: refId,
        tracePath: [...path, refId],
      });
      return;
    }

    const recipePath = [...path, `Recipe v${recipeVersion.versionNumber}`];
    for (const line of recipeVersion.lines) {
      inspectNode(
        line.refKind,
        line.refId,
        restrictions,
        ctx,
        recipePath,
        nextVisited,
        conflicts,
      );
    }
    return;
  }

  if (refKind === 'STOCK_LOT') {
    const lot = ctx.stockLotsById[refId];
    if (!lot) {
      conflicts.push({
        status: 'CANNOT_VERIFY',
        reasonCode: 'INCOMPLETE_COMPOSITION',
        restrictionType: null,
        matchedLabel: refId,
        tracePath: [...path, refId],
      });
      return;
    }

    inspectNode(
      lot.refKind,
      lot.refId,
      restrictions,
      ctx,
      [...path, `${lot.label} (${lot.batchCode})`],
      nextVisited,
      conflicts,
    );
  }
}

// We roll all discovered warnings into one decisive safety verdict: FORBIDDEN > CANNOT_VERIFY > PREFERENCE_ONLY > SUITABLE.
export function checkEligibility(
  refKind: FoodReferenceKind,
  refId: string,
  restrictions: DogRestriction[],
  ctx: EligibilityCatalogContext,
): EligibilityResult {
  const conflicts: EligibilityConflict[] = [];
  inspectNode(refKind, refId, restrictions, ctx, [], new Set<string>(), conflicts);

  let status: EligibilityStatus = 'SUITABLE';
  if (conflicts.some((c) => c.status === 'FORBIDDEN')) {
    status = 'FORBIDDEN';
  } else if (conflicts.some((c) => c.status === 'CANNOT_VERIFY')) {
    status = 'CANNOT_VERIFY';
  } else if (conflicts.some((c) => c.status === 'PREFERENCE_ONLY')) {
    status = 'PREFERENCE_ONLY';
  }

  return {
    status,
    engineVersion: ELIGIBILITY_ENGINE_VERSION,
    conflicts,
    canAutoPlan: status === 'SUITABLE' || status === 'PREFERENCE_ONLY',
    requiresWarningOnManualLog: status === 'FORBIDDEN' || status === 'CANNOT_VERIFY',
  };
}

// Whenever an owner adds or edits a dog's allergy, we scan future planned meals and flag any affected plan for review.
export function evaluatePlansAfterRestrictionChange(
  plans: MealPlan[],
  meals: PlannedMeal[],
  updatedRestrictions: DogRestriction[],
  ctx: EligibilityCatalogContext,
  todayIso: string = new Date().toISOString().slice(0, 10),
): { flaggedPlanIds: string[]; flaggedMealIds: string[]; reasonsByMealId: Record<string, string> } {
  const activePlanIds = new Set(
    plans.filter((p) => p.status !== 'ARCHIVED').map((p) => p.id),
  );
  const flaggedPlanSet = new Set<string>();
  const flaggedMealIds: string[] = [];
  const reasonsByMealId: Record<string, string> = {};

  for (const meal of meals) {
    // Only future meals (today or later) are flagged; past records remain untouched.
    if (meal.plannedDate < todayIso || !activePlanIds.has(meal.mealPlanId)) {
      continue;
    }

    const unsafeReasons: string[] = [];
    for (const item of meal.items) {
      const verdict = checkEligibility(item.refKind, item.refId, updatedRestrictions, ctx);
      if (verdict.status === 'FORBIDDEN' || verdict.status === 'CANNOT_VERIFY') {
        unsafeReasons.push(`${item.label}: ${verdict.status}`);
      }
    }

    if (unsafeReasons.length > 0) {
      flaggedPlanSet.add(meal.mealPlanId);
      flaggedMealIds.push(meal.id);
      reasonsByMealId[meal.id] = unsafeReasons.join('; ');
    }
  }

  return {
    flaggedPlanIds: Array.from(flaggedPlanSet),
    flaggedMealIds,
    reasonsByMealId,
  };
}

// We translate an unverifiable safety verdict into one clear, plain-language reason
// so owners immediately understand why a community-verified listing still cannot be auto-planned.
export function getCannotVerifyReason(
  catalogItemId: string,
  verdict: EligibilityResult,
  ctx: EligibilityCatalogContext,
): CannotVerifyReasonCode | null {
  if (verdict.status !== 'CANNOT_VERIFY') {
    return null;
  }

  const item = ctx.catalogItemsById[catalogItemId];
  const comp = item ? ctx.compositionVersionsById[item.activeCompositionVersionId] : undefined;
  if (!comp || comp.lines.length === 0) {
    return 'MISSING_COMPOSITION_LINES';
  }

  const genericLines = comp.lines.filter(
    (line) => line.hasGenericDeclaration || hasGenericLabelText(line.rawLabelText),
  );
  if (
    genericLines.length > 0 ||
    verdict.conflicts.some((conflict) => conflict.reasonCode === 'GENERIC_DECLARATION')
  ) {
    const hasDerivativeWording = genericLines.some((line) => {
      const normalized = line.rawLabelText
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim();
      return GENERIC_DERIVATIVE_PATTERNS.some((pattern) => pattern.test(normalized));
    });
    return hasDerivativeWording ? 'GENERIC_DERIVATIVES' : 'UNSPECIFIED_SPECIES';
  }

  if (verdict.conflicts.some((conflict) => conflict.reasonCode === 'UNMAPPED_INGREDIENT')) {
    return 'UNMAPPED_INGREDIENT';
  }

  return 'INCOMPLETE_RATIOS';
}

export type CommunitySafetySeverity = 'SAFE' | 'PREFERENCE_WARN' | 'SEVERE_LOCK';

export interface CommunityRecipeSafetyGate {
  eligibility: EligibilityResult;
  isHiddenByDefault: boolean;
  isLockedBehindWarning: boolean;
  severityLevel: CommunitySafetySeverity;
  violatedConstraints: string[];
}

// We guard the community recipe gallery like a bouncer checking an allergy card at the door.
// Any recipe containing a strict allergen, intolerance, vet ban, or unverified mix stays hidden by default
// and locked behind a severe warning until the owner explicitly acknowledges the danger.
export function evaluateCommunityRecipeSafety(
  recipeVersionId: string,
  restrictions: DogRestriction[],
  ctx: EligibilityCatalogContext,
): CommunityRecipeSafetyGate {
  const eligibility = checkEligibility('RECIPE_VERSION', recipeVersionId, restrictions, ctx);

  // We build a clear list of every broken safety rule so the owner sees exactly why a recipe is locked.
  const violatedConstraints = Array.from(
    new Set(
      eligibility.conflicts.map((conflict) => {
        const ruleTag = conflict.restrictionType ?? conflict.reasonCode;
        const trace = conflict.tracePath.join(' -> ');
        return `${ruleTag}: ${conflict.matchedLabel} (${trace})`;
      }),
    ),
  );

  if (eligibility.status === 'FORBIDDEN' || eligibility.status === 'CANNOT_VERIFY') {
    return {
      eligibility,
      isHiddenByDefault: true,
      isLockedBehindWarning: true,
      severityLevel: 'SEVERE_LOCK',
      violatedConstraints,
    };
  }

  if (eligibility.status === 'PREFERENCE_ONLY') {
    return {
      eligibility,
      isHiddenByDefault: false,
      isLockedBehindWarning: false,
      severityLevel: 'PREFERENCE_WARN',
      violatedConstraints,
    };
  }

  return {
    eligibility,
    isHiddenByDefault: false,
    isLockedBehindWarning: false,
    severityLevel: 'SAFE',
    violatedConstraints: [],
  };
}
