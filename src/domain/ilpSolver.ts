// We solve meal and inventory gram allocations using repeatable Simplex and Branch-and-Bound math with zero guesswork.
// Every solution strictly respects Allocation(item) <= AvailableStock(item) and yields identical results for identical inputs.
import type { StockLot, StockReservation } from '../types/domain';

export type ConstraintSense = '<=' | '>=' | '=';

export interface LinearConstraint {
  coefficients: number[];
  sense?: ConstraintSense;
  rhs: number;
}

export interface LinearProgramInput {
  objective: number[]; // Maximize sum(objective[j] * x[j]) with x[j] >= 0
  constraints: LinearConstraint[];
}

export interface LinearProgramSolution {
  status: 'OPTIMAL' | 'INFEASIBLE' | 'UNBOUNDED';
  objectiveValue: number;
  values: number[];
  iterations: number;
}

export interface IntegerLinearProgramInput extends LinearProgramInput {
  integerIndices: number[];
  maxNodes?: number;
}

export interface InventoryAllocationCandidate {
  lotId: string;
  availableGrams: number;
  fefoUrgencyBonus: number;
  rotationPenalty: number;
}

export interface InventoryAllocationInput {
  targetGrams: number;
  stepGrams?: number;
  candidates: InventoryAllocationCandidate[];
}

export interface InventoryAllocationResult {
  allocations: Array<{ lotId: string; allocatedGrams: number }>;
  totalAllocatedGrams: number;
  shortfallGrams: number;
  solverStatus: 'OPTIMAL' | 'INFEASIBLE' | 'UNBOUNDED';
}

const EPS = 1e-8;
const MAX_SIMPLEX_ITERS = 2500;

// We pre-aggregate active reservation locks by stock pack ID once so repeated checks run in constant time (PERF-9).
export function buildReservedGramsByLotMap(activeReservations: StockReservation[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const r of activeReservations) {
    if (r.status === 'ACTIVE') {
      map.set(r.stockLotId, (map.get(r.stockLotId) ?? 0) + Math.max(0, r.reservedGrams));
    }
  }
  return map;
}

// We compute how many unreserved grams remain on a shelf after subtracting every active lock held by meal plans.
export function computeAvailableStockGrams(
  lot: Pick<StockLot, 'id' | 'remainingGrams'>,
  activeReservations: StockReservation[] | Map<string, number>,
): number {
  const lockedGrams =
    activeReservations instanceof Map
      ? (activeReservations.get(lot.id) ?? 0)
      : activeReservations
          .filter((r) => r.stockLotId === lot.id && r.status === 'ACTIVE')
          .reduce((sum, r) => sum + Math.max(0, r.reservedGrams), 0);
  return Math.max(0, Math.round((lot.remainingGrams - lockedGrams) * 10) / 10);
}

// We pivot a Simplex tableau in place using Bland's lowest-index tie-breaker so the solver never cycles or drifts.
function runSimplexPhase(
  tableau: number[][],
  basis: number[],
  numCols: number,
  maxIterations: number,
): { status: 'OPTIMAL' | 'UNBOUNDED' | 'ITERATION_LIMIT'; iterations: number } {
  const numRows = basis.length;
  let iterations = 0;

  while (iterations < maxIterations) {
    // Bland's rule: choose the first column with a strictly positive reduced cost in the objective row.
    let enterCol = -1;
    for (let j = 0; j < numCols; j += 1) {
      if (tableau[numRows][j] > EPS) {
        enterCol = j;
        break;
      }
    }
    if (enterCol === -1) {
      return { status: 'OPTIMAL', iterations };
    }

    // Minimum ratio test with lowest basic-index tie-break (Bland's rule).
    let leaveRow = -1;
    let bestRatio = Number.POSITIVE_INFINITY;
    for (let i = 0; i < numRows; i += 1) {
      const aij = tableau[i][enterCol];
      if (aij > EPS) {
        const ratio = tableau[i][numCols] / aij;
        if (
          ratio < bestRatio - EPS ||
          (Math.abs(ratio - bestRatio) <= EPS &&
            (leaveRow === -1 || basis[i] < basis[leaveRow]))
        ) {
          bestRatio = ratio;
          leaveRow = i;
        }
      }
    }

    if (leaveRow === -1) {
      return { status: 'UNBOUNDED', iterations };
    }

    // Normalize pivot row and eliminate entering column from every other row.
    const pivot = tableau[leaveRow][enterCol];
    for (let j = 0; j <= numCols; j += 1) {
      tableau[leaveRow][j] /= pivot;
    }
    for (let i = 0; i <= numRows; i += 1) {
      if (i === leaveRow) {
        continue;
      }
      const factor = tableau[i][enterCol];
      if (Math.abs(factor) > EPS) {
        for (let j = 0; j <= numCols; j += 1) {
          tableau[i][j] -= factor * tableau[leaveRow][j];
        }
      }
    }

    basis[leaveRow] = enterCol;
    iterations += 1;
  }

  return { status: 'ITERATION_LIMIT', iterations };
}

// We solve any linear program (maximize c^T x with <=, >=, or = constraints and x >= 0) using Two-Phase Simplex.
export function solveLinearProgram(input: LinearProgramInput): LinearProgramSolution {
  const n = input.objective.length;
  if (n === 0) {
    return { status: 'OPTIMAL', objectiveValue: 0, values: [], iterations: 0 };
  }

  // Normalize constraints so every right-hand side is non-negative.
  const normConstraints: Array<{ coeffs: number[]; sense: ConstraintSense; rhs: number }> = [];
  for (const con of input.constraints) {
    let sense: ConstraintSense = con.sense ?? '<=';
    let rhs = con.rhs;
    const coeffs = Array.from({ length: n }, (_, j) => con.coefficients[j] ?? 0);
    if (rhs < -EPS) {
      rhs = -rhs;
      for (let j = 0; j < n; j += 1) {
        coeffs[j] = -coeffs[j];
      }
      if (sense === '<=') {
        sense = '>=';
      } else if (sense === '>=') {
        sense = '<=';
      }
    }
    normConstraints.push({ coeffs, sense, rhs: Math.max(0, rhs) });
  }

  const m = normConstraints.length;
  if (m === 0) {
    const unbounded = input.objective.some((c) => c > EPS);
    return {
      status: unbounded ? 'UNBOUNDED' : 'OPTIMAL',
      objectiveValue: 0,
      values: new Array<number>(n).fill(0),
      iterations: 0,
    };
  }

  // Count slack, surplus, and artificial columns needed for Two-Phase Simplex.
  let slackCount = 0;
  let artificialCount = 0;
  for (const c of normConstraints) {
    if (c.sense === '<=' || c.sense === '>=') {
      slackCount += 1;
    }
    if (c.sense === '>=' || c.sense === '=') {
      artificialCount += 1;
    }
  }

  const totalCols = n + slackCount + artificialCount;
  const tableau: number[][] = Array.from({ length: m + 1 }, () =>
    new Array<number>(totalCols + 1).fill(0),
  );
  const basis: number[] = new Array<number>(m).fill(-1);
  const artificialCols: number[] = [];

  let nextSlackCol = n;
  let nextArtCol = n + slackCount;

  for (let i = 0; i < m; i += 1) {
    const con = normConstraints[i];
    for (let j = 0; j < n; j += 1) {
      tableau[i][j] = con.coeffs[j];
    }
    tableau[i][totalCols] = con.rhs;

    if (con.sense === '<=') {
      tableau[i][nextSlackCol] = 1;
      basis[i] = nextSlackCol;
      nextSlackCol += 1;
    } else if (con.sense === '>=') {
      tableau[i][nextSlackCol] = -1;
      nextSlackCol += 1;
      tableau[i][nextArtCol] = 1;
      basis[i] = nextArtCol;
      artificialCols.push(nextArtCol);
      nextArtCol += 1;
    } else {
      tableau[i][nextArtCol] = 1;
      basis[i] = nextArtCol;
      artificialCols.push(nextArtCol);
      nextArtCol += 1;
    }
  }

  let totalIterations = 0;

  // Phase 1: Minimize sum of artificial helpers (= maximize -sum(a_k)) to locate a valid starting point.
  if (artificialCols.length > 0) {
    for (const artCol of artificialCols) {
      tableau[m][artCol] = -1;
    }
    // Eliminate basic artificial columns from Phase 1 objective row by adding their rows.
    for (let i = 0; i < m; i += 1) {
      if (artificialCols.includes(basis[i])) {
        for (let j = 0; j <= totalCols; j += 1) {
          tableau[m][j] += tableau[i][j];
        }
      }
    }

    const phase1 = runSimplexPhase(tableau, basis, totalCols, MAX_SIMPLEX_ITERS);
    totalIterations += phase1.iterations;

    // Phase 1 objective value is -tableau[m][totalCols]; anything below -EPS or non-optimal means no valid solution exists.
    const phase1Obj = -tableau[m][totalCols];
    if (phase1.status !== 'OPTIMAL' || phase1Obj < -1e-5) {
      return {
        status: 'INFEASIBLE',
        objectiveValue: 0,
        values: new Array<number>(n).fill(0),
        iterations: totalIterations,
      };
    }

    // Pivot out any artificial column still lingering at zero in the basis.
    for (let i = 0; i < m; i += 1) {
      if (artificialCols.includes(basis[i])) {
        let pivotCol = -1;
        for (let j = 0; j < n + slackCount; j += 1) {
          if (Math.abs(tableau[i][j]) > EPS) {
            pivotCol = j;
            break;
          }
        }
        if (pivotCol !== -1) {
          const pv = tableau[i][pivotCol];
          for (let j = 0; j <= totalCols; j += 1) {
            tableau[i][j] /= pv;
          }
          for (let r = 0; r <= m; r += 1) {
            if (r === i) continue;
            const factor = tableau[r][pivotCol];
            if (Math.abs(factor) > EPS) {
              for (let j = 0; j <= totalCols; j += 1) {
                tableau[r][j] -= factor * tableau[i][j];
              }
            }
          }
          basis[i] = pivotCol;
        }
      }
    }
  }

  // Phase 2: Drop artificial columns and optimize the real user objective over original + slack columns.
  const phase2Cols = n + slackCount;
  const p2Tableau: number[][] = Array.from({ length: m + 1 }, () =>
    new Array<number>(phase2Cols + 1).fill(0),
  );
  for (let i = 0; i < m; i += 1) {
    for (let j = 0; j < phase2Cols; j += 1) {
      p2Tableau[i][j] = tableau[i][j];
    }
    p2Tableau[i][phase2Cols] = tableau[i][totalCols];
  }
  for (let j = 0; j < n; j += 1) {
    p2Tableau[m][j] = input.objective[j];
  }
  // Eliminate basic columns from the Phase 2 objective row.
  for (let i = 0; i < m; i += 1) {
    const bCol = basis[i];
    if (bCol >= 0 && bCol < phase2Cols) {
      const coeff = p2Tableau[m][bCol];
      if (Math.abs(coeff) > EPS) {
        for (let j = 0; j <= phase2Cols; j += 1) {
          p2Tableau[m][j] -= coeff * p2Tableau[i][j];
        }
      }
    }
  }

  const phase2 = runSimplexPhase(p2Tableau, basis, phase2Cols, MAX_SIMPLEX_ITERS);
  totalIterations += phase2.iterations;

  if (phase2.status === 'UNBOUNDED') {
    return {
      status: 'UNBOUNDED',
      objectiveValue: 0,
      values: new Array<number>(n).fill(0),
      iterations: totalIterations,
    };
  }
  if (phase2.status === 'ITERATION_LIMIT') {
    return {
      status: 'INFEASIBLE',
      objectiveValue: 0,
      values: new Array<number>(n).fill(0),
      iterations: totalIterations,
    };
  }

  const values = new Array<number>(n).fill(0);
  for (let i = 0; i < m; i += 1) {
    const col = basis[i];
    if (col >= 0 && col < n) {
      values[col] = Math.max(0, p2Tableau[i][phase2Cols]);
    }
  }

  const objectiveValue = values.reduce((sum, val, j) => sum + val * input.objective[j], 0);
  return {
    status: 'OPTIMAL',
    objectiveValue,
    values,
    iterations: totalIterations,
  };
}

// We search whole-number solutions deterministically via Branch-and-Bound over Simplex relaxations.
export function solveIntegerLinearProgram(
  input: IntegerLinearProgramInput,
): LinearProgramSolution {
  const n = input.objective.length;
  const maxNodes = input.maxNodes ?? 128;
  const intSet = new Set<number>(input.integerIndices);

  let bestSolution: LinearProgramSolution | null = null;
  let bestObjective = Number.NEGATIVE_INFINITY;
  let totalIterations = 0;
  let nodesVisited = 0;

  const stack: LinearConstraint[][] = [input.constraints];

  while (stack.length > 0 && nodesVisited < maxNodes) {
    const currentConstraints = stack.pop()!;
    nodesVisited += 1;

    const lp = solveLinearProgram({
      objective: input.objective,
      constraints: currentConstraints,
    });
    totalIterations += lp.iterations;

    if (lp.status !== 'OPTIMAL') {
      continue;
    }
    // Prune branches that cannot beat the best whole-number answer found so far.
    if (lp.objectiveValue <= bestObjective + 1e-6) {
      continue;
    }

    // Pick the first fractional integer-constrained slot (deterministic lowest-index tie-break).
    let branchIdx = -1;
    let maxFracDist = 0;
    for (let j = 0; j < n; j += 1) {
      if (!intSet.has(j)) {
        continue;
      }
      const frac = Math.abs(lp.values[j] - Math.round(lp.values[j]));
      if (frac > 1e-5) {
        const distFromHalf = 0.5 - Math.abs(frac - 0.5);
        if (branchIdx === -1 || distFromHalf > maxFracDist + EPS) {
          maxFracDist = distFromHalf;
          branchIdx = j;
        }
      }
    }

    if (branchIdx === -1) {
      const snappedValues = lp.values.map((v, j) => (intSet.has(j) ? Math.round(v) : v));
      const exactObj = snappedValues.reduce((sum, v, j) => sum + v * input.objective[j], 0);
      if (exactObj > bestObjective + EPS) {
        bestObjective = exactObj;
        bestSolution = {
          status: 'OPTIMAL',
          objectiveValue: exactObj,
          values: snappedValues,
          iterations: totalIterations,
        };
      }
      continue;
    }

    const floorVal = Math.floor(lp.values[branchIdx]);
    const ceilVal = Math.ceil(lp.values[branchIdx]);

    const unitCoeffs = new Array<number>(n).fill(0);
    unitCoeffs[branchIdx] = 1;

    // Push lower branch then upper branch (LIFO explores upper branch first for fast feasible incumbents).
    if (floorVal >= 0) {
      stack.push([
        ...currentConstraints,
        { coefficients: unitCoeffs, sense: '<=', rhs: floorVal },
      ]);
    }
    stack.push([
      ...currentConstraints,
      { coefficients: unitCoeffs, sense: '>=', rhs: ceilVal },
    ]);
  }

  if (bestSolution) {
    return {
      ...bestSolution,
      iterations: totalIterations,
    };
  }

  return {
    status: 'INFEASIBLE',
    objectiveValue: 0,
    values: new Array<number>(n).fill(0),
    iterations: totalIterations,
  };
}

// We turn household stock shelves into a clean ILP enforcing Allocation(item) <= AvailableStock(item) for every pack.
export function solveInventoryAllocation(
  input: InventoryAllocationInput,
): InventoryAllocationResult {
  const stepGrams = Math.max(1, Math.round(input.stepGrams ?? 5));
  const targetGrams = Math.max(0, Math.round(input.targetGrams));
  const targetUnits = Math.floor(targetGrams / stepGrams);

  const usable = input.candidates
    .map((c) => ({
      ...c,
      maxUnits: Math.floor(Math.max(0, c.availableGrams) / stepGrams),
    }))
    .filter((c) => c.maxUnits > 0);

  if (targetUnits <= 0 || usable.length === 0) {
    return {
      allocations: [],
      totalAllocatedGrams: 0,
      shortfallGrams: targetGrams,
      solverStatus: 'OPTIMAL',
    };
  }

  // Objective rewards using stock before expiry and penalizes recently fed items to preserve variety.
  const objective = usable.map(
    (c) => Math.max(0.1, 100 + c.fefoUrgencyBonus - c.rotationPenalty * 5),
  );
  const constraints: LinearConstraint[] = [];

  // Hard cap: combined allocation across lots never exceeds the slot demand.
  constraints.push({
    coefficients: new Array<number>(usable.length).fill(1),
    sense: '<=',
    rhs: targetUnits,
  });

  // Strict per-item inventory cap: Allocation(item) <= AvailableStock(item).
  for (let i = 0; i < usable.length; i += 1) {
    const coeffs = new Array<number>(usable.length).fill(0);
    coeffs[i] = 1;
    constraints.push({
      coefficients: coeffs,
      sense: '<=',
      rhs: usable[i].maxUnits,
    });
  }

  const solved = solveIntegerLinearProgram({
    objective,
    constraints,
    integerIndices: usable.map((_, idx) => idx),
  });

  if (solved.status !== 'OPTIMAL') {
    return {
      allocations: [],
      totalAllocatedGrams: 0,
      shortfallGrams: targetGrams,
      solverStatus: solved.status,
    };
  }

  const allocations: Array<{ lotId: string; allocatedGrams: number }> = [];
  let totalAllocatedGrams = 0;

  for (let i = 0; i < usable.length; i += 1) {
    const units = Math.max(0, Math.min(usable[i].maxUnits, Math.round(solved.values[i])));
    const grams = Math.min(usable[i].availableGrams, units * stepGrams);
    if (grams > 0) {
      allocations.push({ lotId: usable[i].lotId, allocatedGrams: grams });
      totalAllocatedGrams += grams;
    }
  }

  return {
    allocations,
    totalAllocatedGrams,
    shortfallGrams: Math.max(0, targetGrams - totalAllocatedGrams),
    solverStatus: 'OPTIMAL',
  };
}
