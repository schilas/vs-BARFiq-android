// We keep historical recipes untouched when editing, measure real freezer yields, and sort stock by earliest expiry.
import type { RecipeLine, RecipeVersion, StockLot } from '../types/domain';

export interface NextRecipeVersionInput {
  id: string;
  lines: RecipeLine[];
  yieldGrams: number;
  defaultPortions: number;
  notes: string;
  createdAt: string;
}

export interface BatchPortionSummary {
  rawTotalGrams: number;
  actualYieldGrams: number;
  portionCount: number;
  gramsPerPortion: number;
  yieldFactor: number;
}

export interface StockAlertReport {
  expiredLots: StockLot[];
  expiringSoonLots: StockLot[];
  totalRemainingGrams: number;
  daysOfStockRemaining: number;
  isLowStock: boolean;
}

function round(val: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(val * factor) / factor;
}

// We publish a fresh recipe edition with the next number so past meal logs keep pointing to the original mix.
export function createNextRecipeVersion(
  previousVersion: RecipeVersion,
  input: NextRecipeVersionInput,
): RecipeVersion {
  const rawTotalGrams = round(
    input.lines.reduce((sum, line) => sum + Math.max(0, line.grams), 0),
    1,
  );
  return {
    id: input.id,
    recipeId: previousVersion.recipeId,
    versionNumber: previousVersion.versionNumber + 1,
    lines: input.lines.map((line) => ({ ...line })),
    rawTotalGrams,
    yieldGrams: Math.max(1, round(input.yieldGrams, 1)),
    defaultPortions: Math.max(1, Math.round(input.defaultPortions)),
    notes: input.notes,
    createdAt: input.createdAt,
    syncStatus: 'PENDING_UPLOAD',
  };
}

// We divide the actual weighed batch into equal freezer portions and measure shrinkage or added water.
export function calculateBatchPortions(
  rawTotalGrams: number,
  actualYieldGrams: number,
  portionCount: number,
): BatchPortionSummary {
  const safeRaw = Math.max(1, rawTotalGrams);
  const safeYield = Math.max(1, actualYieldGrams);
  const safePortions = Math.max(1, Math.round(portionCount));

  return {
    rawTotalGrams: round(safeRaw, 1),
    actualYieldGrams: round(safeYield, 1),
    portionCount: safePortions,
    gramsPerPortion: round(safeYield / safePortions, 1),
    yieldFactor: round(safeYield / safeRaw, 4),
  };
}

// We place the soonest-to-expire packs at the front of the shelf (First Expired, First Out) without altering the original shelf.
export function sortLotsFefo(lots: StockLot[]): StockLot[] {
  return [...lots].sort((a, b) => {
    const timeDiff = new Date(a.expiresAt).getTime() - new Date(b.expiresAt).getTime();
    if (timeDiff !== 0) {
      return timeDiff;
    }
    return a.id.localeCompare(b.id);
  });
}

// We scan active household stock to warn about packs nearing expiration or total reserves dropping below three days.
export function evaluateStockAlerts(
  lots: StockLot[],
  combinedDailyGrams: number,
  referenceNowIso: string = new Date().toISOString(),
  expiryThresholdDays: number = 3,
  lowStockDaysThreshold: number = 3,
): StockAlertReport {
  const nowMs = new Date(referenceNowIso).getTime();
  const soonCutoffMs = nowMs + expiryThresholdDays * 24 * 60 * 60 * 1000;

  const activeLots = sortLotsFefo(lots.filter((lot) => lot.remainingGrams > 0));
  const expiredLots: StockLot[] = [];
  const expiringSoonLots: StockLot[] = [];
  let usableGrams = 0;

  for (const lot of activeLots) {
    const expMs = new Date(lot.expiresAt).getTime();
    if (expMs < nowMs) {
      expiredLots.push(lot);
    } else {
      usableGrams += lot.remainingGrams;
      if (expMs <= soonCutoffMs) {
        expiringSoonLots.push(lot);
      }
    }
  }

  const safeDailyGrams = Math.max(1, combinedDailyGrams);
  const daysOfStockRemaining = round(usableGrams / safeDailyGrams, 1);

  return {
    expiredLots,
    expiringSoonLots,
    totalRemainingGrams: round(usableGrams, 1),
    daysOfStockRemaining,
    isLowStock: combinedDailyGrams > 0 && daysOfStockRemaining < lowStockDaysThreshold,
  };
}
