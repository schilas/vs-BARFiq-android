// We audit immutable feeding snapshots across 30 to 60 days to spot mineral, EPA/DHA, and protein-variety gaps.
// From those exact findings we build an allergen-safe corrective shopping list rounded up to real retail pack sizes.
import type {
  AllergenGroupKey,
  Dog,
  DogNutritionalTargets,
  DogRestriction,
  FeedingSnapshot,
  Ingredient,
  IngredientCategory,
  ShoppingItem,
  StockLot,
  StockReservation,
} from '../types/domain';
import { checkEligibility, type EligibilityCatalogContext } from './eligibilityEngine';
import { computeAvailableStockGrams } from './ilpSolver';
import {
  evaluateRollingWindowNutrition,
  extractMealProvenance,
  snapshotToMealNutritionSummary,
  type PeriodNutritionBalance,
} from './nutritionEngine';

export const RETROSPECTIVE_MIN_DAYS = 30;
export const RETROSPECTIVE_MAX_DAYS = 60;
export const PROTEIN_OVEREXPOSURE_THRESHOLD_PERCENT = 60;

export type RetrospectiveDeficitCode =
  | 'CA_P_RATIO'
  | 'ZINC'
  | 'COPPER'
  | 'EPA_DHA'
  | 'PROTEIN'
  | 'FAT';

export interface RetrospectiveDeficitFinding {
  code: RetrospectiveDeficitCode;
  dailyActual: number | null;
  dailyTarget: number | null;
  unit: string;
}

export interface ProteinShareEntry {
  group: AllergenGroupKey;
  totalGrams: number;
  sharePercent: number;
  isOverexposed: boolean;
}

export interface RetrospectiveAuditReport {
  windowDays: number;
  auditedMealCount: number;
  balance: PeriodNutritionBalance;
  keyDeficits: RetrospectiveDeficitFinding[];
  proteinShares: ProteinShareEntry[];
  overexposedProteins: ProteinShareEntry[];
}

export interface RetailPackRounding {
  packSizeGrams: number;
  packCount: number;
  roundedGrams: number;
}

const RETAIL_PACK_GRAMS_BY_CATEGORY: Record<IngredientCategory, number> = {
  MUSCLE_MEAT: 500,
  RAW_MEATY_BONE: 500,
  LIVER: 250,
  SECRETING_ORGAN: 250,
  OILY_FISH: 250,
  VEGETABLE: 250,
  FRUIT: 250,
  DAIRY_FERMENTED: 250,
  EGG: 300,
  OIL_FAT: 250,
  SUPPLEMENT: 100,
};

function round(val: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(val * factor) / factor;
}

// We round any needed shortfall up to whole retail packages so owners never buy awkward fractional grams.
export function roundToRetailPack(
  gramsNeeded: number,
  category: IngredientCategory,
): RetailPackRounding {
  const packSizeGrams = RETAIL_PACK_GRAMS_BY_CATEGORY[category] ?? 500;
  const safeNeeded = Math.max(0, gramsNeeded);
  if (safeNeeded <= 0) {
    return { packSizeGrams, packCount: 0, roundedGrams: 0 };
  }
  const packCount = Math.ceil(safeNeeded / packSizeGrams);
  return {
    packSizeGrams,
    packCount,
    roundedGrams: packCount * packSizeGrams,
  };
}

// We inspect immutable historical feeding snapshots across a 30-to-60-day window for macro, micro, and protein-rotation gaps.
export function auditFeedingHistory(params: {
  snapshots: FeedingSnapshot[];
  targets: DogNutritionalTargets;
  ctx: EligibilityCatalogContext;
  windowDays: number;
  referenceNowIso?: string;
}): RetrospectiveAuditReport {
  const windowDays = Math.max(
    RETROSPECTIVE_MIN_DAYS,
    Math.min(RETROSPECTIVE_MAX_DAYS, Math.round(params.windowDays)),
  );
  const referenceNowIso = params.referenceNowIso ?? new Date().toISOString();
  const nowMs = Date.parse(referenceNowIso);
  const cutoffMs = nowMs - windowDays * 24 * 60 * 60 * 1000;

  const inWindowSnapshots = params.snapshots.filter((snap) => {
    const t = Date.parse(snap.capturedAt);
    return Number.isFinite(t) && t >= cutoffMs && t <= nowMs;
  });

  // Read nutrition strictly from immutable frozen snapshots (never recomputing mutated live recipes).
  const datedMeals = inWindowSnapshots.map((snap) => ({
    capturedAt: snap.capturedAt,
    summary: snapshotToMealNutritionSummary(snap),
  }));

  const rolling = evaluateRollingWindowNutrition(
    datedMeals,
    params.targets,
    windowDays,
    referenceNowIso,
  );
  const balance = rolling.balance;

  const keyDeficits: RetrospectiveDeficitFinding[] = [];

  if (
    balance.caToPRatioStatus === 'DEFICIENT' ||
    balance.nutrients.ca_g.status === 'DEFICIENT'
  ) {
    keyDeficits.push({
      code: 'CA_P_RATIO',
      dailyActual: balance.caToPRatio,
      dailyTarget: params.targets.caToPRatioMin,
      unit: 'Ca:P',
    });
  }
  if (balance.nutrients.zn_mg.status === 'DEFICIENT') {
    keyDeficits.push({
      code: 'ZINC',
      dailyActual: balance.nutrients.zn_mg.dailyAverageKnown,
      dailyTarget: balance.nutrients.zn_mg.targetMin,
      unit: 'mg',
    });
  }
  if (balance.nutrients.cu_mg.status === 'DEFICIENT') {
    keyDeficits.push({
      code: 'COPPER',
      dailyActual: balance.nutrients.cu_mg.dailyAverageKnown,
      dailyTarget: balance.nutrients.cu_mg.targetMin,
      unit: 'mg',
    });
  }
  if (
    balance.omega3Breakdown.status === 'DEFICIENT' ||
    balance.nutrients.omega_3_mg.status === 'DEFICIENT'
  ) {
    keyDeficits.push({
      code: 'EPA_DHA',
      dailyActual: balance.omega3Breakdown.epaPlusDhaDailyMg,
      dailyTarget: balance.omega3Breakdown.targetMinEpaDhaMg,
      unit: 'mg',
    });
  }
  if (balance.nutrients.protein_g.status === 'DEFICIENT') {
    keyDeficits.push({
      code: 'PROTEIN',
      dailyActual: balance.nutrients.protein_g.dailyAverageKnown,
      dailyTarget: balance.nutrients.protein_g.targetMin,
      unit: 'g',
    });
  }
  if (balance.nutrients.fat_g.status === 'DEFICIENT') {
    keyDeficits.push({
      code: 'FAT',
      dailyActual: balance.nutrients.fat_g.dailyAverageKnown,
      dailyTarget: balance.nutrients.fat_g.targetMin,
      unit: 'g',
    });
  }

  // Sum animal protein grams from each immutable snapshot to spot single-species overexposure (> 60%).
  const gramsByGroup = new Map<AllergenGroupKey, number>();
  let totalAnimalGrams = 0;

  for (const snap of inWindowSnapshots) {
    const frozenMap =
      snap.proteinGramsByGroup && Object.keys(snap.proteinGramsByGroup).length > 0
        ? snap.proteinGramsByGroup
        : extractMealProvenance(
            snap.frozenItems.map((i) => ({ refKind: i.refKind, refId: i.refId, grams: i.grams })),
            params.ctx,
          ).proteinGramsByGroup;

    for (const [groupKey, rawVal] of Object.entries(frozenMap)) {
      const val = Number(rawVal ?? 0);
      if (val > 0) {
        const key = groupKey as AllergenGroupKey;
        gramsByGroup.set(key, (gramsByGroup.get(key) ?? 0) + val);
        totalAnimalGrams += val;
      }
    }
  }

  const proteinShares: ProteinShareEntry[] = Array.from(gramsByGroup.entries())
    .map(([group, totalGrams]) => {
      const sharePercent =
        totalAnimalGrams > 0 ? round((totalGrams / totalAnimalGrams) * 100, 1) : 0;
      return {
        group,
        totalGrams: round(totalGrams, 1),
        sharePercent,
        isOverexposed: sharePercent > PROTEIN_OVEREXPOSURE_THRESHOLD_PERCENT,
      };
    })
    .sort((a, b) => b.sharePercent - a.sharePercent || a.group.localeCompare(b.group));

  return {
    windowDays,
    auditedMealCount: inWindowSnapshots.length,
    balance,
    keyDeficits,
    proteinShares,
    overexposedProteins: proteinShares.filter((p) => p.isOverexposed),
  };
}

// We pick the strongest safe ingredient for a specific nutritional shortfall while steering clear of allergies and overexposed meats.
function pickCorrectiveIngredient(
  categories: IngredientCategory[],
  scoreFn: (ing: Ingredient) => number,
  dog: Dog,
  restrictions: DogRestriction[],
  overexposedSet: Set<AllergenGroupKey>,
  ctx: EligibilityCatalogContext,
): Ingredient | null {
  const monoprotein =
    dog.dietStyle === 'MONOPROTEIN' ? (dog.monoproteinSource ?? null) : null;

  const eligible = Object.values(ctx.ingredientsById).filter((ing) => {
    if (!categories.includes(ing.category)) {
      return false;
    }
    const verdict = checkEligibility('INGREDIENT', ing.id, restrictions, ctx);
    if (verdict.status !== 'SUITABLE') {
      return false;
    }
    if (monoprotein && ing.allergenGroups.length > 0 && !ing.allergenGroups.includes(monoprotein)) {
      return false;
    }
    return scoreFn(ing) > 0;
  });

  if (eligible.length === 0) {
    return null;
  }

  // Prefer ingredients that do NOT belong to any overexposed protein group (>60%).
  const nonOverexposed = eligible.filter(
    (ing) => !ing.allergenGroups.some((g) => overexposedSet.has(g)),
  );
  const pool = nonOverexposed.length > 0 ? nonOverexposed : eligible;

  return pool.sort((a, b) => {
    const scoreDiff = scoreFn(b) - scoreFn(a);
    return scoreDiff !== 0 ? scoreDiff : a.id.localeCompare(b.id);
  })[0];
}

// We convert audit deficits and protein overexposures into retail-pack-rounded corrective shopping items after subtracting free stock.
export function generateCorrectiveShoppingList(params: {
  audit: RetrospectiveAuditReport;
  dog: Dog;
  restrictions: DogRestriction[];
  stockLots: StockLot[];
  activeReservations: StockReservation[];
  ctx: EligibilityCatalogContext;
  shoppingListId: string;
  householdId: string;
  referenceDateIso?: string;
}): ShoppingItem[] {
  const {
    audit,
    dog,
    restrictions,
    stockLots,
    activeReservations,
    ctx,
    shoppingListId,
    householdId,
    referenceDateIso,
  } = params;

  const overexposedSet = new Set<AllergenGroupKey>(audit.overexposedProteins.map((p) => p.group));

  // Measure unexpired, unreserved suitable stock per ingredient so corrective purchases never count spoiled packs.
  const refDay = referenceDateIso ? referenceDateIso.slice(0, 10) : '';
  const freeStockByIngId = new Map<string, number>();
  for (const lot of stockLots) {
    if (lot.refKind !== 'INGREDIENT' || lot.remainingGrams <= 0) {
      continue;
    }
    if (refDay && lot.expiresAt.slice(0, 10) < refDay) {
      continue;
    }
    const verdict = checkEligibility('STOCK_LOT', lot.id, restrictions, ctx);
    if (!verdict.canAutoPlan) {
      continue;
    }
    const avail = computeAvailableStockGrams(lot, activeReservations);
    if (avail > 0) {
      freeStockByIngId.set(lot.refId, (freeStockByIngId.get(lot.refId) ?? 0) + avail);
    }
  }

  const recommendations = new Map<
    string,
    { ingredient: Ingredient; requiredGrams: number; reasons: string[] }
  >();

  const addRecommendation = (ingredient: Ingredient | null, grams: number, reason: string) => {
    if (!ingredient || grams <= 0) {
      return;
    }
    const existing = recommendations.get(ingredient.id);
    if (existing) {
      existing.requiredGrams += grams;
      if (!existing.reasons.includes(reason)) {
        existing.reasons.push(reason);
      }
    } else {
      recommendations.set(ingredient.id, {
        ingredient,
        requiredGrams: grams,
        reasons: [reason],
      });
    }
  };

  for (const deficit of audit.keyDeficits) {
    if (deficit.code === 'CA_P_RATIO') {
      const bestCa = pickCorrectiveIngredient(
        ['RAW_MEATY_BONE', 'SUPPLEMENT'],
        (ing) => ing.nutrientsPer100g.ca_g ?? 0,
        dog,
        restrictions,
        overexposedSet,
        ctx,
      );
      addRecommendation(bestCa, bestCa?.category === 'SUPPLEMENT' ? 100 : 1000, 'Ca:P deficit');
    } else if (deficit.code === 'ZINC') {
      const bestZn = pickCorrectiveIngredient(
        ['MUSCLE_MEAT', 'SECRETING_ORGAN'],
        (ing) => ing.nutrientsPer100g.zn_mg ?? 0,
        dog,
        restrictions,
        overexposedSet,
        ctx,
      );
      addRecommendation(bestZn, 1000, 'Zn deficit');
    } else if (deficit.code === 'COPPER') {
      const bestCu = pickCorrectiveIngredient(
        ['LIVER', 'SUPPLEMENT'],
        (ing) => ing.nutrientsPer100g.cu_mg ?? 0,
        dog,
        restrictions,
        overexposedSet,
        ctx,
      );
      addRecommendation(bestCu, 250, 'Cu deficit');
    } else if (deficit.code === 'EPA_DHA') {
      const bestOmega = pickCorrectiveIngredient(
        ['OILY_FISH', 'OIL_FAT'],
        (ing) => (ing.nutrientsPer100g.epa_mg ?? 0) + (ing.nutrientsPer100g.dha_mg ?? 0),
        dog,
        restrictions,
        overexposedSet,
        ctx,
      );
      addRecommendation(bestOmega, bestOmega?.category === 'OIL_FAT' ? 250 : 500, 'EPA/DHA deficit');
    } else if (deficit.code === 'PROTEIN' || deficit.code === 'FAT') {
      const bestMacro = pickCorrectiveIngredient(
        ['MUSCLE_MEAT'],
        (ing) =>
          deficit.code === 'PROTEIN'
            ? (ing.nutrientsPer100g.protein_g ?? 0)
            : (ing.nutrientsPer100g.fat_g ?? 0),
        dog,
        restrictions,
        overexposedSet,
        ctx,
      );
      addRecommendation(bestMacro, 1000, `${deficit.code} deficit`);
    }
  }

  // If any single protein exceeded 60%, add a clean alternative rotation protein pack to rebalance diet variety.
  if (audit.overexposedProteins.length > 0 && dog.dietStyle !== 'MONOPROTEIN') {
    const overList = audit.overexposedProteins.map((p) => `${p.group} (${p.sharePercent}%)`).join(', ');
    const rotationMeat = pickCorrectiveIngredient(
      ['MUSCLE_MEAT'],
      (ing) => ing.nutrientsPer100g.protein_g ?? 0,
      dog,
      restrictions,
      overexposedSet,
      ctx,
    );
    addRecommendation(rotationMeat, 1000, `Protein rotation (>60%: ${overList})`);
  }

  const items: ShoppingItem[] = [];
  const sortedRecs = Array.from(recommendations.values()).sort((a, b) =>
    a.ingredient.id.localeCompare(b.ingredient.id),
  );

  for (const rec of sortedRecs) {
    const inStockGrams = Math.round(freeStockByIngId.get(rec.ingredient.id) ?? 0);
    const requiredGrams = Math.round(rec.requiredGrams);
    const rawShortfall = Math.max(0, requiredGrams - inStockGrams);
    const packed = roundToRetailPack(rawShortfall, rec.ingredient.category);

    items.push({
      id: `${shoppingListId}-${rec.ingredient.id}`,
      shoppingListId,
      householdId,
      refKind: 'INGREDIENT',
      refId: rec.ingredient.id,
      label: rec.ingredient.nameCs,
      requiredGrams,
      inStockGrams,
      toBuyGrams: packed.roundedGrams,
      packSizeGrams: packed.packSizeGrams,
      packCount: packed.packCount,
      correctionReason: rec.reasons.join(' + '),
      manualPrice: null,
      isPurchased: packed.roundedGrams === 0,
      syncStatus: 'PENDING_UPLOAD',
    });
  }

  return items;
}
