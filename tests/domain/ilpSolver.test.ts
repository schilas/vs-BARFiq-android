// We verify our deterministic Simplex + Branch-and-Bound ILP solver and strict Allocation(item) <= AvailableStock(item) guarantees.
import { describe, expect, it } from 'vitest';
import {
  solveIntegerLinearProgram,
  solveInventoryAllocation,
  solveLinearProgram,
} from '../../src/domain/ilpSolver';

describe('Deterministic Simplex LP & Branch-and-Bound ILP solver', () => {
  it('solves standard linear programs deterministically with Simplex', () => {
    // Maximize 3*x1 + 2*x2 subject to: x1 + x2 <= 4, 2*x1 + x2 <= 5, x >= 0
    // Optimal LP solution: x1 = 1, x2 = 3, objective = 9.
    const res = solveLinearProgram({
      objective: [3, 2],
      constraints: [
        { coefficients: [1, 1], rhs: 4 },
        { coefficients: [2, 1], rhs: 5 },
      ],
    });

    expect(res.status).toBe('OPTIMAL');
    expect(res.objectiveValue).toBeCloseTo(9, 4);
    expect(res.values[0]).toBeCloseTo(1, 4);
    expect(res.values[1]).toBeCloseTo(3, 4);
  });

  it('finds exact integer optimum via Branch-and-Bound when LP relaxation is fractional', () => {
    // Maximize 5*x1 + 4*x2 subject to: x1 + x2 <= 5, 10*x1 + 6*x2 <= 45, x1, x2 >= 0 integer
    // LP optimum: x1 = 3.75, x2 = 1.25 (obj = 23.75).
    // Exact ILP optimum: x1 = 3, x2 = 2 (obj = 23).
    const res = solveIntegerLinearProgram({
      objective: [5, 4],
      constraints: [
        { coefficients: [1, 1], rhs: 5 },
        { coefficients: [10, 6], rhs: 45 },
      ],
      integerIndices: [0, 1],
    });

    expect(res.status).toBe('OPTIMAL');
    expect(res.values[0]).toBe(3);
    expect(res.values[1]).toBe(2);
    expect(res.objectiveValue).toBe(23);
  });

  it('strictly enforces Allocation(item) <= AvailableStock(item) and prioritizes expiring unpenalized stock', () => {
    const run1 = solveInventoryAllocation({
      targetGrams: 350,
      stepGrams: 5,
      candidates: [
        {
          lotId: 'lot-soon',
          availableGrams: 180,
          fefoUrgencyBonus: 10,
          rotationPenalty: 0,
        },
        {
          lotId: 'lot-later-fresh',
          availableGrams: 250,
          fefoUrgencyBonus: 2,
          rotationPenalty: 0,
        },
        {
          lotId: 'lot-penalized',
          availableGrams: 500,
          fefoUrgencyBonus: 1,
          rotationPenalty: 8,
        },
      ],
    });

    const run2 = solveInventoryAllocation({
      targetGrams: 350,
      stepGrams: 5,
      candidates: [
        {
          lotId: 'lot-soon',
          availableGrams: 180,
          fefoUrgencyBonus: 10,
          rotationPenalty: 0,
        },
        {
          lotId: 'lot-later-fresh',
          availableGrams: 250,
          fefoUrgencyBonus: 2,
          rotationPenalty: 0,
        },
        {
          lotId: 'lot-penalized',
          availableGrams: 500,
          fefoUrgencyBonus: 1,
          rotationPenalty: 8,
        },
      ],
    });

    // Strict determinism
    expect(run1).toEqual(run2);

    // Hard constraint: Allocation(item) <= AvailableStock(item) for every single lot!
    const byLot = Object.fromEntries(run1.allocations.map((a) => [a.lotId, a.allocatedGrams]));
    expect(byLot['lot-soon'] ?? 0).toBeLessThanOrEqual(180);
    expect(byLot['lot-later-fresh'] ?? 0).toBeLessThanOrEqual(250);
    expect(byLot['lot-penalized'] ?? 0).toBeLessThanOrEqual(500);

    // Should exhaust lot-soon (180g) first, then take 170g from lot-later-fresh, and 0g from lot-penalized.
    expect(byLot['lot-soon']).toBe(180);
    expect(byLot['lot-later-fresh']).toBe(170);
    expect(byLot['lot-penalized'] ?? 0).toBe(0);
    expect(run1.totalAllocatedGrams).toBe(350);
    expect(run1.shortfallGrams).toBe(0);
  });
});
