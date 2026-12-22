// We calculate each dog's exact daily energy and micronutrient targets using repeatable FEDIAF nutrition math.
// Changing weight, birth date, life stage, condition, or activity recalculates the full target sheet immediately.
// Source: FEDIAF Nutritional Guidelines for Complete and Complementary Pet Food for Cats and Dogs (2024)
import { DOG_BREEDS_BY_ID } from '../data/breeds';
import { NUTRIENT_DEFINITIONS } from '../data/nutrients';
import {
  NUTRITION_ENGINE_VERSION,
  type ActivityLevel,
  type Dog,
  type DogNutritionalTargets,
  type LifeStage,
  type MuscleConditionScore,
  type NutrientKey,
  type NutrientTargetRange,
} from '../types/domain';

// We turn two calendar dates into a clean month count like counting monthly milestones on a puppy wall chart.
export function calculateAgeMonths(birthDateIso: string, referenceDateIso: string): number {
  const birth = new Date(`${birthDateIso.slice(0, 10)}T00:00:00Z`);
  const ref = new Date(`${referenceDateIso.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(birth.getTime()) || Number.isNaN(ref.getTime())) {
    return 12;
  }
  const yearDiff = ref.getUTCFullYear() - birth.getUTCFullYear();
  const monthDiff = ref.getUTCMonth() - birth.getUTCMonth();
  const dayAdjustment = ref.getUTCDate() < birth.getUTCDate() ? -1 : 0;
  return Math.max(0, yearDiff * 12 + monthDiff + dayAdjustment);
}

// We suggest a sensible life stage from age and breed maturity so owners get smart defaults while staying in control.
export function suggestLifeStage(breedId: string, ageMonths: number): LifeStage {
  const breed = DOG_BREEDS_BY_ID[breedId];
  const maturityMonths = breed?.growthMaturityMonths ?? 12;
  const seniorMonths = (breed?.seniorAgeYears ?? 8) * 12;

  if (ageMonths < maturityMonths) {
    return 'PUPPY_GROWING';
  }
  if (ageMonths < maturityMonths + 6) {
    return 'YOUNG_ADULT';
  }
  if (ageMonths >= seniorMonths) {
    return 'SENIOR';
  }
  return 'ADULT';
}

const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  LOW: 0.85,
  NORMAL: 1.0,
  HIGH: 1.25,
  WORKING_SPORT: 1.6,
};

const MCS_PROTEIN_MULTIPLIERS: Record<MuscleConditionScore, number> = {
  NORMAL: 1.0,
  MILD_LOSS: 1.08,
  MODERATE_LOSS: 1.15,
  SEVERE_LOSS: 1.22,
};

function roundTo(amount: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(amount * factor) / factor;
}

// We compute a dog's resting energy, active daily energy, raw BARF portion grams, and every Layer 1 nutrient window.
export function calculateDogNutritionalNeeds(
  dog: Dog,
  referenceDateIso: string = new Date().toISOString().slice(0, 10),
): DogNutritionalTargets {
  const breed = DOG_BREEDS_BY_ID[dog.breedId];
  const ageMonths = calculateAgeMonths(dog.birthDate, referenceDateIso);
  const factorsApplied: string[] = [];

  // When a dog is clearly overweight (BCS 7-9) we aim toward target weight; otherwise we anchor on current weight.
  const safeCurrentWeight = Math.max(0.5, dog.currentWeightKg);
  const safeTargetWeight = Math.max(0.5, dog.targetWeightKg || safeCurrentWeight);
  const effectiveWeightKg =
    dog.bcs >= 7 ? Math.min(safeCurrentWeight, safeTargetWeight) : safeCurrentWeight;

  // Resting Energy Requirement follows the classic Kleiber metabolic scaling rule: 70 * (kg ^ 0.75).
  const rerKcal = 70 * effectiveWeightKg ** 0.75;

  // We choose the life-stage multiplier based on growth maturity, neuter status, and daily workload.
  let stageMultiplier = dog.isNeutered ? 1.45 : 1.6;
  const maturityMonths = breed?.growthMaturityMonths ?? 12;

  if (dog.lifeStage === 'PUPPY_GROWING') {
    const isEarlyGrowth = ageMonths < maturityMonths * 0.5;
    stageMultiplier = isEarlyGrowth ? 2.6 : 2.0;
    factorsApplied.push(isEarlyGrowth ? 'puppy_early_growth_2.6x' : 'puppy_late_growth_2.0x');
  } else if (dog.lifeStage === 'YOUNG_ADULT') {
    stageMultiplier = 1.7;
    factorsApplied.push('young_adult_1.7x');
  } else if (dog.lifeStage === 'SENIOR') {
    stageMultiplier = 1.3;
    factorsApplied.push('senior_1.3x');
  } else if (dog.lifeStage === 'PREGNANT_LACTATING') {
    stageMultiplier = 2.3;
    factorsApplied.push('pregnant_lactating_2.3x');
  } else {
    factorsApplied.push(dog.isNeutered ? 'adult_neutered_1.45x' : 'adult_intact_1.6x');
  }

  const activityMultiplier = ACTIVITY_MULTIPLIERS[dog.activityLevel];
  factorsApplied.push(`activity_${dog.activityLevel.toLowerCase()}_${activityMultiplier}x`);

  // We gently nudge daily calories up for underweight dogs and down for overweight dogs.
  let bcsMultiplier = 1.0;
  if (dog.bcs <= 3) {
    bcsMultiplier = 1.12;
    factorsApplied.push('bcs_underweight_1.12x');
  } else if (dog.bcs >= 7) {
    bcsMultiplier = 0.88;
    factorsApplied.push('bcs_overweight_0.88x');
  }

  const computedMerKcal = roundTo(rerKcal * stageMultiplier * activityMultiplier * bcsMultiplier, 1);
  // If the owner or vet explicitly set a daily calorie target within safe bounds, we anchor all targets to it.
  const hasKcalOverride =
    typeof dog.customDailyKcalOverride === 'number' &&
    Number.isFinite(dog.customDailyKcalOverride) &&
    dog.customDailyKcalOverride >= 100 &&
    dog.customDailyKcalOverride <= 15000;
  const merKcal = hasKcalOverride ? roundTo(dog.customDailyKcalOverride!, 1) : computedMerKcal;
  if (hasKcalOverride) {
    factorsApplied.push('custom_daily_kcal_override');
  }

  // Typical raw BARF meal density averages ~160 kcal per 100g, so dividing daily energy gives realistic raw grams.
  const dailyFoodGrams = Math.round((merKcal / 160) * 100);

  // We split total daily raw weight according to the dog's chosen feeding style (PREY 80/10/10, Monoprotein, CUSTOM, or classic BARF).
  const isGrowing = dog.lifeStage === 'PUPPY_GROWING';
  const dietStyle = dog.dietStyle ?? 'BARF_CLASSIC';
  let barfBreakdownGrams: DogNutritionalTargets['barfBreakdownGrams'];

  if (dietStyle === 'PREY_80_10_10') {
    const muscleMeat = Math.round(dailyFoodGrams * 0.8);
    const rawMeatyBone = Math.round(dailyFoodGrams * 0.1);
    const liver = Math.round(dailyFoodGrams * 0.05);
    const secretingOrgan = Math.max(1, dailyFoodGrams - muscleMeat - rawMeatyBone - liver);
    barfBreakdownGrams = {
      muscleMeat,
      rawMeatyBone,
      liver,
      secretingOrgan,
      plantAndFunctional: 0,
    };
    factorsApplied.push('diet_style_prey_80_10_10');
  } else if (dietStyle === 'CUSTOM') {
    // We normalize custom macro shares to 100% so any manual ratio splits daily grams cleanly without gaps.
    const rawMuscle = Math.max(0, dog.customMusclePct ?? 70);
    const rawBone = Math.max(0, dog.customBonePct ?? 12);
    const rawLiver = Math.max(0, dog.customLiverPct ?? 5);
    const rawSecreting = Math.max(0, dog.customSecretingOrganPct ?? 5);
    const rawPlant = Math.max(0, dog.customPlantPct ?? 8);
    const totalPct = rawMuscle + rawBone + rawLiver + rawSecreting + rawPlant;
    const norm = totalPct > 0 ? totalPct : 100;
    const mPct = totalPct > 0 ? rawMuscle / norm : 0.7;
    const bPct = totalPct > 0 ? rawBone / norm : 0.12;
    const lPct = totalPct > 0 ? rawLiver / norm : 0.05;
    const sPct = totalPct > 0 ? rawSecreting / norm : 0.05;
    const pPct = totalPct > 0 ? rawPlant / norm : 0.08;

    const muscleMeat = Math.round(dailyFoodGrams * mPct);
    const rawMeatyBone = Math.round(dailyFoodGrams * bPct);
    const liver = Math.round(dailyFoodGrams * lPct);
    const secretingOrgan = Math.round(dailyFoodGrams * sPct);
    const plantAndFunctional =
      pPct === 0
        ? 0
        : Math.max(0, dailyFoodGrams - muscleMeat - rawMeatyBone - liver - secretingOrgan);

    barfBreakdownGrams = {
      muscleMeat,
      rawMeatyBone,
      liver,
      secretingOrgan,
      plantAndFunctional,
    };
    factorsApplied.push('diet_style_custom');
  } else {
    const rmbRatio = isGrowing ? 0.14 : 0.12;
    const muscleRatio = isGrowing ? 0.68 : 0.7;
    const muscleMeat = Math.round(dailyFoodGrams * muscleRatio);
    const rawMeatyBone = Math.round(dailyFoodGrams * rmbRatio);
    const liver = Math.round(dailyFoodGrams * 0.05);
    const secretingOrgan = Math.round(dailyFoodGrams * 0.05);
    barfBreakdownGrams = {
      muscleMeat,
      rawMeatyBone,
      liver,
      secretingOrgan,
      plantAndFunctional: Math.max(
        0,
        dailyFoodGrams - muscleMeat - rawMeatyBone - liver - secretingOrgan,
      ),
    };
    if (dietStyle === 'MONOPROTEIN') {
      factorsApplied.push(
        `diet_style_monoprotein_${(dog.monoproteinSource ?? 'unspecified').toLowerCase()}`,
      );
    }
  }

  // Large and giant puppies need a tighter calcium-to-phosphorus corridor to protect developing joints and bones.
  const isLargeOrGiantPuppy =
    isGrowing && (breed?.sizeCategory === 'LARGE' || breed?.sizeCategory === 'GIANT');
  const caToPRatioMin = isLargeOrGiantPuppy ? 1.2 : 1.1;
  const caToPRatioMax = isLargeOrGiantPuppy ? 1.6 : 2.0;

  // We scale every FEDIAF per-1000-kcal target proportionally to this dog's exact daily energy need.
  const kcalScale = merKcal / 1000;
  const proteinBoost = MCS_PROTEIN_MULTIPLIERS[dog.mcs];
  if (proteinBoost > 1) {
    factorsApplied.push(`mcs_protein_support_${proteinBoost}x`);
  }

  const nutrients = {} as Record<NutrientKey, NutrientTargetRange>;
  for (const def of NUTRIENT_DEFINITIONS) {
    const rawMin = isGrowing ? def.fediafPuppyPer1000KcalMin : def.fediafAdultPer1000KcalMin;
    const rawRec = isGrowing
      ? def.fediafPuppyPer1000KcalRecommended
      : def.fediafAdultPer1000KcalRecommended;
    const rawMax = isGrowing ? def.fediafPuppyPer1000KcalSafeMax : def.fediafAdultPer1000KcalSafeMax;

    const extraMultiplier = def.key === 'protein_g' ? proteinBoost : 1;

    nutrients[def.key] = {
      key: def.key,
      unit: def.unit,
      min: rawMin !== null ? roundTo(rawMin * kcalScale * extraMultiplier, 3) : null,
      recommended: rawRec !== null ? roundTo(rawRec * kcalScale * extraMultiplier, 3) : null,
      safeMax: rawMax !== null ? roundTo(rawMax * kcalScale, 3) : null,
    };
  }

  return {
    engineVersion: NUTRITION_ENGINE_VERSION,
    dogId: dog.id,
    ageMonths,
    effectiveWeightKg: roundTo(effectiveWeightKg, 2),
    rerKcal: roundTo(rerKcal, 1),
    merKcal,
    dailyFoodGrams,
    barfBreakdownGrams,
    caToPRatioMin,
    caToPRatioMax,
    nutrients,
    factorsApplied,
  };
}
