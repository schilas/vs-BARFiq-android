// We define every shared data shape in one master blueprint so all parts of BARFiq speak the same clear language.
// Source: https://www.typescriptlang.org/docs/handbook/2/everyday-types.html

export const LEGAL_CONSENT_VERSION = '2026-10-v2.0';
export const NUTRITION_ENGINE_VERSION = '2.0.0-fediaf-2024';
export const ELIGIBILITY_ENGINE_VERSION = '2.0.0';
export const COMMUNITY_VERIFICATION_THRESHOLD = 3;
export const LOCAL_LOG_RETENTION_DAYS = 90;

export type LocaleCode = 'cs' | 'en';
export type ThemeMode = 'light' | 'dark' | 'system';
export type SyncStatus = 'SYNCED' | 'PENDING_UPLOAD' | 'PENDING_DELETE' | 'CONFLICT';

// We group household access into three clear key rings so owners keep control while family members can still log meals.
export type HouseholdRole = 'OWNER' | 'ADMIN' | 'MEMBER';

export interface AppUser {
  id: string;
  email: string;
  displayName: string;
  isSystemAdmin: boolean;
  authMode: 'supabase' | 'local';
  createdAt: string;
}

// We store a permanent receipt showing when a person accepted the informational liability disclaimer.
export interface UserLegalConsent {
  id: string;
  userId: string;
  consentVersion: string;
  consentTextHash: string;
  acceptedAt: string;
  locale: LocaleCode;
  syncStatus: SyncStatus;
}

export interface Household {
  id: string;
  name: string;
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
  version: number;
  syncStatus: SyncStatus;
}

export interface HouseholdMember {
  id: string;
  householdId: string;
  userId: string;
  userEmail: string;
  displayName: string;
  role: HouseholdRole;
  joinedAt: string;
  syncStatus: SyncStatus;
}

export interface HouseholdInvitation {
  id: string;
  householdId: string;
  invitedEmail: string;
  role: Exclude<HouseholdRole, 'OWNER'>;
  inviteCode: string;
  status: 'PENDING' | 'ACCEPTED' | 'REVOKED' | 'EXPIRED';
  createdByUserId: string;
  createdAt: string;
  expiresAt?: string;
  syncStatus: SyncStatus;
}

// We sort breeds by adult size so puppy growth curves and calcium safety windows match real biology.
export type BreedSizeCategory = 'TOY' | 'SMALL' | 'MEDIUM' | 'LARGE' | 'GIANT';
export type DogSex = 'MALE' | 'FEMALE';
export type LifeStage =
  | 'PUPPY_GROWING'
  | 'YOUNG_ADULT'
  | 'ADULT'
  | 'SENIOR'
  | 'PREGNANT_LACTATING';
export type ActivityLevel = 'LOW' | 'NORMAL' | 'HIGH' | 'WORKING_SPORT';
export type MuscleConditionScore = 'NORMAL' | 'MILD_LOSS' | 'MODERATE_LOSS' | 'SEVERE_LOSS';
export type DietStyle = 'BARF_CLASSIC' | 'PREY_80_10_10' | 'MONOPROTEIN' | 'CUSTOM';

// We let owners customize which raw food groups go into each daily feeding time (for example, morning bones and evening muscle).
export interface MealSlotRoutine {
  slotNumber: number;
  name: string;
  allowedCategories: IngredientCategory[];
}

export interface DogBreed {
  id: string;
  nameCs: string;
  nameEn: string;
  sizeCategory: BreedSizeCategory;
  typicalAdultWeightMinKg: number;
  typicalAdultWeightMaxKg: number;
  growthMaturityMonths: number;
  seniorAgeYears: number;
  predispositionsCs: string[];
  predispositionsEn: string[];
}

export interface Dog {
  id: string;
  householdId: string;
  name: string;
  breedId: string;
  sex: DogSex;
  birthDate: string; // YYYY-MM-DD
  isNeutered: boolean;
  photoDataUrl: string | null;
  photoStoragePath: string | null;
  currentWeightKg: number;
  targetWeightKg: number;
  lifeStage: LifeStage;
  activityLevel: ActivityLevel;
  bcs: number; // 1 to 9, ideal 5
  mcs: MuscleConditionScore;
  mealsPerDay: number;
  dietStyle?: DietStyle;
  monoproteinSource?: AllergenGroupKey | null;
  mealSlotRoutines?: MealSlotRoutine[];
  customMusclePct?: number | null;
  customBonePct?: number | null;
  customLiverPct?: number | null;
  customSecretingOrganPct?: number | null;
  customPlantPct?: number | null;
  customDailyKcalOverride?: number | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  version: number;
  syncStatus: SyncStatus;
}

// We keep a timeline of snapshots whenever a dog grows or changes activity so history stays accurate.
export interface DogProfileVersion {
  id: string;
  dogId: string;
  householdId: string;
  versionNumber: number;
  weightKg: number;
  targetWeightKg: number;
  lifeStage: LifeStage;
  activityLevel: ActivityLevel;
  bcs: number;
  mcs: MuscleConditionScore;
  isNeutered: boolean;
  calculatedMerKcal: number;
  calculatedDailyGrams: number;
  dietStyle?: DietStyle;
  monoproteinSource?: AllergenGroupKey | null;
  mealSlotRoutines?: MealSlotRoutine[];
  customMusclePct?: number | null;
  customBonePct?: number | null;
  customLiverPct?: number | null;
  customSecretingOrganPct?: number | null;
  customPlantPct?: number | null;
  customDailyKcalOverride?: number | null;
  recordedAt: string;
  syncStatus: SyncStatus;
}

// We separate hard medical bans from soft taste dislikes so safety rules never bend.
export type RestrictionType =
  | 'CONFIRMED_ALLERGY'
  | 'SUSPECTED_ALLERGY'
  | 'INTOLERANCE'
  | 'VET_DIET_BAN'
  | 'PREFERENCE';

export type AllergenGroupKey =
  | 'POULTRY'
  | 'CHICKEN'
  | 'TURKEY'
  | 'DUCK'
  | 'OSTRICH'
  | 'BEEF'
  | 'PORK'
  | 'LAMB'
  | 'VENISON'
  | 'RABBIT'
  | 'FISH'
  | 'SHELLFISH'
  | 'DAIRY'
  | 'EGGS'
  | 'GRAINS'
  | 'SOY'
  | 'NIGHTSHADES';

export interface DogRestriction {
  id: string;
  dogId: string;
  householdId: string;
  restrictionType: RestrictionType;
  targetKind: 'INGREDIENT' | 'ALLERGEN_GROUP';
  ingredientId: string | null;
  allergenGroup: AllergenGroupKey | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
  syncStatus: SyncStatus;
}

// We list every exact nutrient we measure in Layer 1 so missing data is always marked unknown instead of zero.
export type NutrientKey =
  | 'energy_kcal'
  | 'protein_g'
  | 'fat_g'
  | 'carbs_g'
  | 'fiber_g'
  | 'moisture_g'
  | 'ash_g'
  | 'ca_g'
  | 'p_g'
  | 'mg_mg'
  | 'k_mg'
  | 'na_mg'
  | 'fe_mg'
  | 'zn_mg'
  | 'cu_mg'
  | 'mn_mg'
  | 'i_mcg'
  | 'se_mcg'
  | 'vit_a_iu'
  | 'vit_d_iu'
  | 'vit_e_mg'
  | 'vit_k_mcg'
  | 'vit_b1_mg'
  | 'vit_b2_mg'
  | 'vit_b3_mg'
  | 'vit_b5_mg'
  | 'vit_b6_mg'
  | 'vit_b9_mcg'
  | 'vit_b12_mcg'
  | 'vit_c_mg'
  | 'taurine_mg'
  | 'omega_3_mg'
  | 'epa_mg'
  | 'dha_mg'
  | 'omega_6_g';

export type NutrientProfilePer100g = Record<NutrientKey, number | null>;

export interface NutrientDefinition {
  key: NutrientKey;
  group: 'MACRO' | 'MINERAL' | 'VITAMIN' | 'FATTY_ACID' | 'AMINO_ACID';
  unit: string;
  symbol: string;
  nameCs: string;
  nameEn: string;
  fediafAdultPer1000KcalMin: number | null;
  fediafAdultPer1000KcalRecommended: number | null;
  fediafAdultPer1000KcalSafeMax: number | null;
  fediafPuppyPer1000KcalMin: number | null;
  fediafPuppyPer1000KcalRecommended: number | null;
  fediafPuppyPer1000KcalSafeMax: number | null;
}

// We track Layer 2 whole-food benefits like berries, kefir, prebiotic fiber, and cartilage alongside exact minerals.
export type FunctionalTagKey =
  | 'ANTIOXIDANTS'
  | 'PROBIOTICS'
  | 'JOINT_COLLAGEN'
  | 'SOLUBLE_FIBER'
  | 'INSOLUBLE_FIBER'
  | 'PREBIOTIC_FIBER'
  | 'DIGESTIVE_ENZYMES'
  | 'OMEGA_MARINE';

export interface FunctionalTagDefinition {
  key: FunctionalTagKey;
  nameCs: string;
  nameEn: string;
  descriptionCs: string;
  descriptionEn: string;
  recommendedWeeklyServings: number;
}

export type IngredientCategory =
  | 'MUSCLE_MEAT'
  | 'RAW_MEATY_BONE'
  | 'LIVER'
  | 'SECRETING_ORGAN'
  | 'OILY_FISH'
  | 'VEGETABLE'
  | 'FRUIT'
  | 'DAIRY_FERMENTED'
  | 'EGG'
  | 'OIL_FAT'
  | 'SUPPLEMENT';

export interface Ingredient {
  id: string;
  nameCs: string;
  nameEn: string;
  descriptionCs?: string;
  descriptionEn?: string;
  aliases: string[];
  category: IngredientCategory;
  allergenGroups: AllergenGroupKey[];
  functionalTags: FunctionalTagKey[];
  nutrientsPer100g: NutrientProfilePer100g;
  usdaFdcId: string | null;
  sourceRef?: string;
  isVerifiedBase: boolean;
}

export type CatalogItemType = 'BARF_MIX' | 'CANNED' | 'TREAT' | 'SUPPLEMENT' | 'DRIED_BARF' | 'SIDE_DISH';
export type VerificationStatus = 'VERIFIED' | 'PENDING_REVIEW' | 'FLAGGED';

// We record each piece printed on a commercial label so vague declarations can be caught automatically.
export interface ProductCompositionLine {
  id: string;
  ingredientId: string | null;
  rawLabelText: string;
  percentage: number | null;
  hasGenericDeclaration: boolean;
}

export interface ProductCompositionVersion {
  id: string;
  catalogItemId: string;
  versionNumber: number;
  isCompositionComplete: boolean;
  lines: ProductCompositionLine[];
  nutrientsPer100g: NutrientProfilePer100g;
  functionalTags: FunctionalTagKey[];
  createdByUserId: string;
  createdAt: string;
}

export interface CatalogItem {
  id: string;
  brand: string;
  nameCs: string;
  nameEn: string;
  descriptionCs?: string;
  descriptionEn?: string;
  itemType: CatalogItemType;
  verificationStatus: VerificationStatus;
  activeCompositionVersionId: string;
  isUnverifiable?: boolean;
  sourceRef?: string;
  labelPhotoDataUrl: string | null;
  labelPhotoStoragePath: string | null;
  createdByUserId: string;
  verifiedByAdminUserId: string | null;
  confirmationCount: number;
  mergedIntoCatalogItemId: string | null;
  createdAt: string;
  updatedAt: string;
  syncStatus: SyncStatus;
}

export interface CommunityVerification {
  id: string;
  catalogItemId: string;
  userId: string;
  isAdminApproval: boolean;
  confirmedAt: string;
  syncStatus: SyncStatus;
}

export interface CompositionReport {
  id: string;
  catalogItemId: string;
  reportedByUserId: string;
  reason: string;
  status: 'OPEN' | 'RESOLVED';
  createdAt: string;
  syncStatus: SyncStatus;
}

// We use four unmistakable safety labels so every meal choice communicates certainty clearly.
export type EligibilityStatus =
  | 'SUITABLE'
  | 'PREFERENCE_ONLY'
  | 'CANNOT_VERIFY'
  | 'FORBIDDEN';

export interface EligibilityConflict {
  status: Exclude<EligibilityStatus, 'SUITABLE'>;
  reasonCode:
    | 'DIRECT_INGREDIENT_BAN'
    | 'ALLERGEN_GROUP_BAN'
    | 'INCOMPLETE_COMPOSITION'
    | 'GENERIC_DECLARATION'
    | 'UNMAPPED_INGREDIENT'
    | 'PREFERENCE_AVOID';
  restrictionType: RestrictionType | null;
  matchedLabel: string;
  tracePath: string[];
}

export interface EligibilityResult {
  status: EligibilityStatus;
  engineVersion: string;
  conflicts: EligibilityConflict[];
  canAutoPlan: boolean;
  requiresWarningOnManualLog: boolean;
}

// We allow recipes to combine raw foods, commercial products, and even nested sub-recipes.
export type FoodReferenceKind = 'INGREDIENT' | 'CATALOG_ITEM' | 'RECIPE_VERSION' | 'STOCK_LOT';

export interface RecipeLine {
  id: string;
  refKind: Exclude<FoodReferenceKind, 'STOCK_LOT'>;
  refId: string;
  grams: number;
}

export interface Recipe {
  id: string;
  householdId: string | null; // null means public community template
  name: string;
  description: string;
  activeVersionId: string;
  isPublicCommunity: boolean;
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
  syncStatus: SyncStatus;
}

export interface RecipeVersion {
  id: string;
  recipeId: string;
  versionNumber: number;
  lines: RecipeLine[];
  rawTotalGrams: number;
  yieldGrams: number;
  defaultPortions: number;
  notes: string;
  createdAt: string;
  syncStatus: SyncStatus;
}

export type StorageLocationType = 'FREEZER' | 'FRIDGE' | 'PANTRY';

export interface StorageLocation {
  id: string;
  householdId: string;
  name: string;
  locationType: StorageLocationType;
  syncStatus: SyncStatus;
}

export interface StockLot {
  id: string;
  householdId: string;
  storageLocationId: string;
  locationType: StorageLocationType;
  refKind: Exclude<FoodReferenceKind, 'STOCK_LOT'>;
  refId: string;
  label: string;
  batchCode: string;
  initialGrams: number;
  remainingGrams: number;
  initialPortions: number;
  remainingPortions: number;
  preparedAt: string;
  expiresAt: string;
  updatedAt: string;
  version: number;
  syncStatus: SyncStatus;
}

export type StockTransactionType =
  | 'BATCH_ADD'
  | 'MANUAL_ADD'
  | 'FEEDING_DEDUCT'
  | 'BATCH_RAW_DEDUCT'
  | 'ADJUSTMENT'
  | 'EXPIRED_DISCARD';

export interface StockTransaction {
  id: string;
  householdId: string;
  stockLotId: string;
  idempotencyKey: string;
  transactionType: StockTransactionType;
  deltaGrams: number;
  deltaPortions: number;
  feedingEventId: string | null;
  createdByUserId: string;
  createdAt: string;
  syncStatus: SyncStatus;
}

// We lock planned freezer portions in real time so two dogs or two plans can never double-book the same pack.
export type StockReservationStatus = 'ACTIVE' | 'CONSUMED' | 'RELEASED' | 'EXPIRED';

export interface StockReservation {
  id: string;
  householdId: string;
  stockLotId: string;
  mealPlanId: string;
  plannedMealId: string | null;
  dogId: string;
  reservedGrams: number;
  status: StockReservationStatus;
  lockToken: string;
  createdAt: string;
  expiresAt: string;
  syncStatus: SyncStatus;
}

export type MealPlanStatus = 'DRAFT' | 'ACTIVE' | 'NEEDS_REVIEW' | 'ARCHIVED';
export type MealPlanMode = 'MANUAL' | 'AUTO_GENERATE' | 'OPTIMIZE';

export interface PlannedMealItem {
  id: string;
  refKind: FoodReferenceKind;
  refId: string;
  label: string;
  grams: number;
  eligibilityAtPlanTime: EligibilityStatus;
}

export interface PlannedMeal {
  id: string;
  mealPlanId: string;
  dogId: string;
  plannedDate: string; // YYYY-MM-DD
  mealSlot: number; // 1 = morning, 2 = evening, etc.
  slotName?: string;
  items: PlannedMealItem[];
  needsReview: boolean;
  reviewReason: string | null;
}

export interface MealPlan {
  id: string;
  householdId: string;
  dogId: string;
  title: string;
  startDate: string;
  endDate: string;
  mode: MealPlanMode;
  status: MealPlanStatus;
  reviewReason: string | null;
  createdAt: string;
  updatedAt: string;
  version: number;
  syncStatus: SyncStatus;
}

export interface FeedingEventItem {
  refKind: FoodReferenceKind;
  refId: string;
  label: string;
  grams: number;
  stockLotId: string | null;
}

export interface FeedingEvent {
  id: string;
  householdId: string;
  dogId: string;
  clientOperationId: string; // Unique key preventing double stock deductions during offline sync
  fedAt: string;
  items: FeedingEventItem[];
  notes: string;
  hadSafetyOverride: boolean;
  loggedByUserId: string;
  createdAt: string;
  syncStatus: SyncStatus;
}

// We freeze a permanent snapshot of what was actually eaten so editing recipes or allergies never rewrites history.
export interface FeedingEntityVersionRefs {
  dogProfileVersionId: string | null;
  recipeVersionIds: string[];
  compositionVersionIds: string[];
}

export interface FeedingSnapshot {
  id: string;
  feedingEventId: string;
  householdId: string;
  dogId: string;
  dogProfileVersionId: string | null;
  engineVersion: string;
  totalGrams: number;
  eligibilityStatusAtFeeding: EligibilityStatus;
  nutrientsKnownTotal: Record<NutrientKey, number>;
  nutrientsUnknownKeys: NutrientKey[];
  nutrientsCompletelyUnknownKeys: NutrientKey[];
  functionalTagsPresent: FunctionalTagKey[];
  frozenItems: FeedingEventItem[];
  caToPRatio?: number | null;
  proteinGramsByGroup?: Partial<Record<AllergenGroupKey, number>>;
  entityVersionRefs?: FeedingEntityVersionRefs;
  capturedAt: string;
  syncStatus: SyncStatus;
}

export interface ShoppingList {
  id: string;
  householdId: string;
  mealPlanId: string | null;
  title: string;
  currency: string;
  createdAt: string;
  updatedAt: string;
  syncStatus: SyncStatus;
}

export interface ShoppingItem {
  id: string;
  shoppingListId: string;
  householdId: string;
  refKind: Exclude<FoodReferenceKind, 'STOCK_LOT'>;
  refId: string;
  label: string;
  requiredGrams: number;
  inStockGrams: number;
  toBuyGrams: number;
  packSizeGrams?: number;
  packCount?: number;
  correctionReason?: string | null;
  manualPrice: number | null; // Purely optional manual entry while shopping
  isPurchased: boolean;
  syncStatus: SyncStatus;
}

export interface WeightRecord {
  id: string;
  householdId: string;
  dogId: string;
  recordedAt: string;
  weightKg: number;
  bcs: number;
  mcs: MuscleConditionScore;
  notes: string;
  syncStatus: SyncStatus;
}

export type HealthEventType =
  | 'STOOL'
  | 'SYMPTOM'
  | 'MEDICATION'
  | 'VACCINATION'
  | 'VET_VISIT';

export interface HealthEvent {
  id: string;
  householdId: string;
  dogId: string;
  eventType: HealthEventType;
  occurredAt: string;
  title: string;
  stoolScore: number | null; // 1 (very hard) to 7 (watery), ideal 2-3
  severity: number | null; // 1 to 5
  medicationDosage?: string | null; // e.g. "16 mg", "1 tablet"
  medicationFrequency?: string | null; // e.g. "2x daily"
  vaccineBatch?: string | null;
  nextDueDate?: string | null; // YYYY-MM-DD booster/re-dose reminder
  notes: string;
  attachmentDataUrl: string | null;
  attachmentStoragePath: string | null;
  syncStatus: SyncStatus;
}

export interface SyncQueueItem {
  id: string;
  idempotencyKey: string;
  entityTable: string;
  entityId: string;
  operation:
    | 'UPSERT'
    | 'DELETE'
    | 'FEEDING_WITH_STOCK'
    | 'RESERVE_STOCK'
    | 'RELEASE_PLAN_RESERVATIONS';
  payloadJson: string;
  createdAt: string;
  attempts: number;
  lastError: string | null;
}

// We collect dynamic daily energy and exact micronutrient windows produced by the FEDIAF calculator.
export interface NutrientTargetRange {
  key: NutrientKey;
  unit: string;
  min: number | null;
  recommended: number | null;
  safeMax: number | null;
}

export interface DogNutritionalTargets {
  engineVersion: string;
  dogId: string;
  ageMonths: number;
  effectiveWeightKg: number;
  rerKcal: number;
  merKcal: number;
  dailyFoodGrams: number;
  barfBreakdownGrams: {
    muscleMeat: number;
    rawMeatyBone: number;
    liver: number;
    secretingOrgan: number;
    plantAndFunctional: number;
  };
  caToPRatioMin: number;
  caToPRatioMax: number;
  nutrients: Record<NutrientKey, NutrientTargetRange>;
  factorsApplied: string[];
}
