// We define the local IndexedDB vault with Dexie 4 so every meal, freezer pack, and dog profile works 100% offline.
// Unique operation keys on stock movements and sync queue entries guarantee zero double-deductions after reconnecting.
// Source: https://dexie.org/docs/Typescript
import { Dexie, type EntityTable } from 'dexie';
import type {
  AppUser,
  CatalogItem,
  CommunityVerification,
  CompositionReport,
  Dog,
  DogBreed,
  DogProfileVersion,
  DogRestriction,
  FeedingEvent,
  FeedingSnapshot,
  HealthEvent,
  Household,
  HouseholdInvitation,
  HouseholdMember,
  Ingredient,
  MealPlan,
  PlannedMeal,
  ProductCompositionVersion,
  Recipe,
  RecipeVersion,
  ShoppingItem,
  ShoppingList,
  StockLot,
  StockTransaction,
  StorageLocation,
  SyncQueueItem,
  UserLegalConsent,
  WeightRecord,
} from '../types/domain';

export type BarfiqDatabase = Dexie & {
  users: EntityTable<AppUser, 'id'>;
  userLegalConsents: EntityTable<UserLegalConsent, 'id'>;
  households: EntityTable<Household, 'id'>;
  householdMembers: EntityTable<HouseholdMember, 'id'>;
  invitations: EntityTable<HouseholdInvitation, 'id'>;
  dogBreeds: EntityTable<DogBreed, 'id'>;
  dogs: EntityTable<Dog, 'id'>;
  dogProfileVersions: EntityTable<DogProfileVersion, 'id'>;
  dogRestrictions: EntityTable<DogRestriction, 'id'>;
  ingredients: EntityTable<Ingredient, 'id'>;
  catalogItems: EntityTable<CatalogItem, 'id'>;
  productCompositionVersions: EntityTable<ProductCompositionVersion, 'id'>;
  communityVerifications: EntityTable<CommunityVerification, 'id'>;
  compositionReports: EntityTable<CompositionReport, 'id'>;
  recipes: EntityTable<Recipe, 'id'>;
  recipeVersions: EntityTable<RecipeVersion, 'id'>;
  mealPlans: EntityTable<MealPlan, 'id'>;
  plannedMeals: EntityTable<PlannedMeal, 'id'>;
  feedingEvents: EntityTable<FeedingEvent, 'id'>;
  feedingSnapshots: EntityTable<FeedingSnapshot, 'id'>;
  storageLocations: EntityTable<StorageLocation, 'id'>;
  stockLots: EntityTable<StockLot, 'id'>;
  stockTransactions: EntityTable<StockTransaction, 'id'>;
  shoppingLists: EntityTable<ShoppingList, 'id'>;
  shoppingItems: EntityTable<ShoppingItem, 'id'>;
  weightRecords: EntityTable<WeightRecord, 'id'>;
  healthEvents: EntityTable<HealthEvent, 'id'>;
  syncQueue: EntityTable<SyncQueueItem, 'id'>;
};

// We construct a typed Dexie database with indexes on household, dog, expiry, and unique idempotency keys.
export function createBarfiqDatabase(dbName: string = 'BARFiqOfflineDB'): BarfiqDatabase {
  const db = new Dexie(dbName) as BarfiqDatabase;

  db.version(1).stores({
    users: '&id, &email',
    userLegalConsents: '&id, userId, [userId+consentVersion], syncStatus',
    households: '&id, createdByUserId, syncStatus',
    householdMembers: '&id, householdId, userId, [householdId+userId], syncStatus',
    invitations: '&id, householdId, &inviteCode, invitedEmail, status',
    dogBreeds: '&id, sizeCategory',
    dogs: '&id, householdId, isActive, syncStatus',
    dogProfileVersions: '&id, dogId, householdId, recordedAt',
    dogRestrictions: '&id, dogId, householdId, restrictionType',
    ingredients: '&id, category',
    catalogItems: '&id, verificationStatus, createdByUserId, syncStatus',
    productCompositionVersions: '&id, catalogItemId',
    communityVerifications: '&id, catalogItemId, [catalogItemId+userId], userId',
    compositionReports: '&id, catalogItemId, status',
    recipes: '&id, householdId, isPublicCommunity',
    recipeVersions: '&id, recipeId',
    mealPlans: '&id, householdId, dogId, status, startDate',
    plannedMeals: '&id, mealPlanId, dogId, plannedDate',
    feedingEvents: '&id, &clientOperationId, householdId, dogId, fedAt, syncStatus',
    feedingSnapshots: '&id, &feedingEventId, householdId, dogId, capturedAt, syncStatus',
    storageLocations: '&id, householdId, locationType',
    stockLots: '&id, householdId, storageLocationId, locationType, expiresAt, remainingGrams',
    stockTransactions: '&id, &idempotencyKey, householdId, stockLotId, feedingEventId',
    shoppingLists: '&id, householdId, mealPlanId',
    shoppingItems: '&id, shoppingListId, householdId',
    weightRecords: '&id, householdId, dogId, recordedAt, syncStatus',
    healthEvents: '&id, householdId, dogId, eventType, occurredAt, syncStatus',
    syncQueue: '&id, &idempotencyKey, entityTable, createdAt',
  });

  return db;
}

export const barfiqDb = createBarfiqDatabase();
