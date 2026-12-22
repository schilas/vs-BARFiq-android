// We verify that every dog gets repeatable, biology-grounded daily calories and micronutrient windows.
import { describe, expect, it } from 'vitest';
import { calculateAgeMonths, calculateDogNutritionalNeeds } from '../../src/domain/dogNeeds';
import type { Dog } from '../../src/types/domain';

function makeDog(overrides: Partial<Dog> = {}): Dog {
  return {
    id: 'dog-1',
    householdId: 'hh-1',
    name: 'Argo',
    breedId: 'breed-border-collie',
    sex: 'MALE',
    birthDate: '2023-12-02',
    isNeutered: false,
    photoDataUrl: null,
    photoStoragePath: null,
    currentWeightKg: 20,
    targetWeightKg: 20,
    lifeStage: 'ADULT',
    activityLevel: 'NORMAL',
    bcs: 5,
    mcs: 'NORMAL',
    mealsPerDay: 2,
    isActive: true,
    createdAt: '2026-12-02T00:00:00Z',
    updatedAt: '2026-12-02T00:00:00Z',
    version: 1,
    syncStatus: 'SYNCED',
    ...overrides,
  };
}

describe('dogNeeds deterministic calculator', () => {
  it('computes exact age in months from birth date', () => {
    expect(calculateAgeMonths('2024-06-02', '2026-12-02')).toBe(30);
    expect(calculateAgeMonths('2026-08-02', '2026-12-02')).toBe(4);
  });

  it('scales daily energy monotonically with activity level and reacts to weight changes (DoD #2)', () => {
    const ref = '2026-12-02';
    const low = calculateDogNutritionalNeeds(makeDog({ activityLevel: 'LOW' }), ref);
    const normal = calculateDogNutritionalNeeds(makeDog({ activityLevel: 'NORMAL' }), ref);
    const high = calculateDogNutritionalNeeds(makeDog({ activityLevel: 'HIGH' }), ref);
    const working = calculateDogNutritionalNeeds(makeDog({ activityLevel: 'WORKING_SPORT' }), ref);

    expect(low.merKcal).toBeLessThan(normal.merKcal);
    expect(normal.merKcal).toBeLessThan(high.merKcal);
    expect(high.merKcal).toBeLessThan(working.merKcal);

    const heavier = calculateDogNutritionalNeeds(
      makeDog({ currentWeightKg: 25, targetWeightKg: 25 }),
      ref,
    );
    expect(heavier.merKcal).toBeGreaterThan(normal.merKcal);
    expect(heavier.nutrients.ca_g.recommended!).toBeGreaterThan(normal.nutrients.ca_g.recommended!);
  });

  it('applies stricter Ca:P ratio bounds and growth energy for giant breed puppies', () => {
    const giantPuppy = calculateDogNutritionalNeeds(
      makeDog({
        breedId: 'breed-great-dane',
        birthDate: '2026-07-02', // 5 months old
        currentWeightKg: 24,
        targetWeightKg: 24,
        lifeStage: 'PUPPY_GROWING',
      }),
      '2026-12-02',
    );
    const adult = calculateDogNutritionalNeeds(makeDog(), '2026-12-02');

    expect(giantPuppy.caToPRatioMin).toBeGreaterThanOrEqual(1.2);
    expect(giantPuppy.caToPRatioMax).toBeLessThanOrEqual(1.6);
    expect(adult.caToPRatioMin).toBeCloseTo(1.1, 2);
    expect(adult.caToPRatioMax).toBeCloseTo(2.0, 2);
    expect(giantPuppy.merKcal).toBeGreaterThan(giantPuppy.rerKcal * 1.9);
  });

  it('adjusts calories for BCS overweight/underweight and produces all Layer 1 micronutrient targets', () => {
    const ideal = calculateDogNutritionalNeeds(makeDog({ bcs: 5 }), '2026-12-02');
    const overweight = calculateDogNutritionalNeeds(
      makeDog({ currentWeightKg: 24, targetWeightKg: 20, bcs: 8 }),
      '2026-12-02',
    );
    const underweight = calculateDogNutritionalNeeds(
      makeDog({ currentWeightKg: 17, targetWeightKg: 20, bcs: 3 }),
      '2026-12-02',
    );

    expect(overweight.merKcal).toBeLessThan(ideal.merKcal);
    expect(underweight.merKcal).toBeGreaterThan(
      calculateDogNutritionalNeeds(
        makeDog({ currentWeightKg: 17, targetWeightKg: 17, bcs: 5 }),
        '2026-12-02',
      ).merKcal,
    );

    // Every required Layer 1 micronutrient has a positive daily target.
    expect(ideal.nutrients.ca_g.min!).toBeGreaterThan(0);
    expect(ideal.nutrients.p_g.min!).toBeGreaterThan(0);
    expect(ideal.nutrients.mg_mg.min!).toBeGreaterThan(0);
    expect(ideal.nutrients.k_mg.min!).toBeGreaterThan(0);
    expect(ideal.nutrients.na_mg.min!).toBeGreaterThan(0);
    expect(ideal.nutrients.fe_mg.min!).toBeGreaterThan(0);
    expect(ideal.nutrients.zn_mg.min!).toBeGreaterThan(0);
    expect(ideal.nutrients.cu_mg.min!).toBeGreaterThan(0);
    expect(ideal.nutrients.mn_mg.min!).toBeGreaterThan(0);
    expect(ideal.nutrients.i_mcg.min!).toBeGreaterThan(0);
    expect(ideal.nutrients.se_mcg.min!).toBeGreaterThan(0);
    expect(ideal.nutrients.vit_a_iu.min!).toBeGreaterThan(0);
    expect(ideal.nutrients.vit_d_iu.min!).toBeGreaterThan(0);
    expect(ideal.nutrients.vit_e_mg.min!).toBeGreaterThan(0);
    expect(ideal.nutrients.vit_k_mcg.min!).toBeGreaterThan(0);
    expect(ideal.nutrients.vit_b12_mcg.min!).toBeGreaterThan(0);
    expect(ideal.nutrients.omega_3_mg.min!).toBeGreaterThan(0);
    expect(ideal.nutrients.omega_6_g.min!).toBeGreaterThan(0);
  });

  it('computes exact PREY 80/10/10 proportions (0% plant) and marks Monoprotein diet style', () => {
    const prey = calculateDogNutritionalNeeds(
      makeDog({ dietStyle: 'PREY_80_10_10' }),
      '2026-12-07',
    );
    expect(prey.barfBreakdownGrams.plantAndFunctional).toBe(0);
    expect(prey.barfBreakdownGrams.muscleMeat / prey.dailyFoodGrams).toBeCloseTo(0.8, 2);
    expect(prey.barfBreakdownGrams.rawMeatyBone / prey.dailyFoodGrams).toBeCloseTo(0.1, 2);
    expect(
      (prey.barfBreakdownGrams.liver + prey.barfBreakdownGrams.secretingOrgan) /
        prey.dailyFoodGrams,
    ).toBeCloseTo(0.1, 2);
    expect(prey.factorsApplied).toContain('diet_style_prey_80_10_10');

    const mono = calculateDogNutritionalNeeds(
      makeDog({ dietStyle: 'MONOPROTEIN', monoproteinSource: 'LAMB' }),
      '2026-12-07',
    );
    expect(mono.factorsApplied).toContain('diet_style_monoprotein_lamb');
  });

  it('honors CUSTOM diet style manual macro percentages and daily kcal override deterministically (P2)', () => {
    const custom = calculateDogNutritionalNeeds(
      makeDog({
        dietStyle: 'CUSTOM',
        customMusclePct: 60,
        customBonePct: 15,
        customLiverPct: 5,
        customSecretingOrganPct: 5,
        customPlantPct: 15,
        customDailyKcalOverride: 1600,
      }),
      '2026-12-22',
    );

    expect(custom.merKcal).toBe(1600);
    expect(custom.dailyFoodGrams).toBe(1000);
    expect(custom.barfBreakdownGrams.muscleMeat).toBe(600);
    expect(custom.barfBreakdownGrams.rawMeatyBone).toBe(150);
    expect(custom.barfBreakdownGrams.liver).toBe(50);
    expect(custom.barfBreakdownGrams.secretingOrgan).toBe(50);
    expect(custom.barfBreakdownGrams.plantAndFunctional).toBe(150);
    expect(custom.factorsApplied).toContain('diet_style_custom');
    expect(custom.factorsApplied).toContain('custom_daily_kcal_override');

    // Zero-plant custom diet yields exactly 0g plantAndFunctional.
    const zeroPlant = calculateDogNutritionalNeeds(
      makeDog({
        dietStyle: 'CUSTOM',
        customMusclePct: 75,
        customBonePct: 15,
        customLiverPct: 5,
        customSecretingOrganPct: 5,
        customPlantPct: 0,
        customDailyKcalOverride: 1600,
      }),
      '2026-12-22',
    );
    expect(zeroPlant.barfBreakdownGrams.plantAndFunctional).toBe(0);
    expect(zeroPlant.barfBreakdownGrams.muscleMeat).toBe(750);
  });
});
