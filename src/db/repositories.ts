// We handle all offline-first reads and writes through atomic Dexie transactions with strict safety and consent gates.
import { DOG_BREEDS } from '../data/breeds';
import {
  SEED_CATALOG_ITEMS,
  SEED_COMMUNITY_RECIPES,
  SEED_COMMUNITY_RECIPE_VERSIONS,
  SEED_COMPOSITION_VERSIONS,
  SEED_INGREDIENTS,
  createNutrientProfile,
} from '../data/catalogSeed';
import { ALL_NUTRIENT_KEYS } from '../data/nutrients';
import { calculateDogNutritionalNeeds } from '../domain/dogNeeds';
import {
  checkEligibility,
  evaluatePlansAfterRestrictionChange,
  type EligibilityCatalogContext,
} from '../domain/eligibilityEngine';
import { computeAvailableStockGrams } from '../domain/ilpSolver';
import {
  generateShoppingListFromPlan,
  generateWeeklyPlan,
  getEligibleSwapCandidates,
  optimizeMealPlan,
} from '../domain/mealPlanner';
import { aggregateMealNutrients, extractMealProvenance } from '../domain/nutritionEngine';
import { calculateBatchPortions, createNextRecipeVersion } from '../domain/recipeBatching';
import {
  auditFeedingHistory,
  generateCorrectiveShoppingList,
  type RetrospectiveAuditReport,
} from '../domain/retrospectiveShopping';
import {
  COMMUNITY_VERIFICATION_THRESHOLD,
  ELIGIBILITY_ENGINE_VERSION,
  LEGAL_CONSENT_VERSION,
  type AppUser,
  type CatalogItem,
  type CatalogItemType,
  type CommunityVerification,
  type CompositionReport,
  type Dog,
  type DogProfileVersion,
  type DogRestriction,
  type EligibilityStatus,
  type FeedingEvent,
  type FeedingEventItem,
  type FeedingSnapshot,
  type FunctionalTagKey,
  type HealthEvent,
  type HealthEventType,
  type Household,
  type HouseholdInvitation,
  type HouseholdMember,
  type HouseholdRole,
  type LocaleCode,
  type MealPlan,
  type MuscleConditionScore,
  type NutrientKey,
  type NutrientProfilePer100g,
  type PlannedMeal,
  type ProductCompositionLine,
  type ProductCompositionVersion,
  type Recipe,
  type RecipeLine,
  type RecipeVersion,
  type ShoppingItem,
  type ShoppingList,
  type StockLot,
  type StockReservation,
  type StockTransaction,
  type StorageLocation,
  type StorageLocationType,
  type SyncQueueItem,
  type UserLegalConsent,
  type WeightRecord,
} from '../types/domain';
import { barfiqDb, type BarfiqDatabase } from './barfiqDb';
import { StockAdjustmentInputSchema } from '../validation/schemas';

let syncQueueOrderSeq = 0;

// We generate standard RFC 4122 UUIDs so every offline record uploads cleanly into PostgreSQL uuid columns.
function makeId(_prefix?: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = Math.floor(Math.random() * 16);
    const v = ch === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function nowIso(): string {
  return new Date().toISOString();
}

export interface CreateDogInput {
  householdId: string;
  name: string;
  breedId: string;
  sex: Dog['sex'];
  birthDate: string;
  isNeutered: boolean;
  photoDataUrl?: string | null;
  photoStoragePath?: string | null;
  currentWeightKg: number;
  targetWeightKg: number;
  lifeStage: Dog['lifeStage'];
  activityLevel: Dog['activityLevel'];
  bcs: number;
  mcs: MuscleConditionScore;
  mealsPerDay: number;
  dietStyle?: Dog['dietStyle'];
  monoproteinSource?: Dog['monoproteinSource'];
  mealSlotRoutines?: Dog['mealSlotRoutines'];
  customMusclePct?: number | null;
  customBonePct?: number | null;
  customLiverPct?: number | null;
  customSecretingOrganPct?: number | null;
  customPlantPct?: number | null;
  customDailyKcalOverride?: number | null;
}

export interface SubmitCommunityProductInput {
  brand: string;
  nameCs: string;
  nameEn: string;
  itemType: CatalogItemType;
  isCompositionComplete: boolean;
  lines: ProductCompositionLine[];
  nutrientsPer100g: Partial<NutrientProfilePer100g>;
  functionalTags: FunctionalTagKey[];
  labelPhotoDataUrl: string | null;
  labelPhotoStoragePath: string | null;
}

export interface LogFeedingInput {
  householdId: string;
  dogId: string;
  clientOperationId?: string;
  plannedMealId?: string | null;
  fedAt: string;
  items: FeedingEventItem[];
  notes: string;
  hadSafetyOverride: boolean;
}

export class BarfiqRepository {
  private readonly db: BarfiqDatabase;

  constructor(database: BarfiqDatabase = barfiqDb) {
    this.db = database;
  }

  // We idempotently top up the local offline shelves with breeds, USDA staples, commercial items, and community recipes.
  // Once a database matches our current seed version and has populated shelves, repeat launches skip bulk writes in <5 ms (PERF-5).
  async ensureReferenceDataSeeded(): Promise<void> {
    const seedVersion = '2026-12-23-v2.3';
    const seedKey = `barfiq_seed_ver:${this.db.name}`;
    try {
      if (globalThis.localStorage?.getItem(seedKey) === seedVersion) {
        const [breedCount, catalogCount] = await Promise.all([
          this.db.dogBreeds.count(),
          this.db.catalogItems.count(),
        ]);
        if (breedCount >= DOG_BREEDS.length && catalogCount >= SEED_CATALOG_ITEMS.length) {
          return;
        }
      }
    } catch {
      // Continue with full seed if localStorage is unavailable.
    }

    await this.db.transaction(
      'rw',
      [
        this.db.dogBreeds,
        this.db.ingredients,
        this.db.catalogItems,
        this.db.productCompositionVersions,
        this.db.recipes,
        this.db.recipeVersions,
      ],
      async () => {
        const [existingCompKeys, existingRecipeVerKeys, existingSeededCatalog] = await Promise.all([
          this.db.productCompositionVersions.toCollection().primaryKeys(),
          this.db.recipeVersions.toCollection().primaryKeys(),
          this.db.catalogItems.bulkGet(SEED_CATALOG_ITEMS.map((c) => c.id)),
        ]);
        const compKeySet = new Set(existingCompKeys);
        const recipeVerKeySet = new Set(existingRecipeVerKeys);

        const missingCompVersions = SEED_COMPOSITION_VERSIONS.filter((v) => !compKeySet.has(v.id));
        const missingRecipeVersions = SEED_COMMUNITY_RECIPE_VERSIONS.filter(
          (v) => !recipeVerKeySet.has(v.id),
        );

        // We promote only the starter catalog shelf to verified while keeping any higher vote count intact and never touching user drafts.
        const mergedSeedCatalog = SEED_CATALOG_ITEMS.map((seedItem, idx) => {
          const existing = existingSeededCatalog[idx];
          if (!existing) {
            return seedItem;
          }
          return {
            ...seedItem,
            activeCompositionVersionId: existing.activeCompositionVersionId || seedItem.activeCompositionVersionId,
            confirmationCount: Math.max(existing.confirmationCount, seedItem.confirmationCount),
            verificationStatus: 'VERIFIED' as const,
            verifiedByAdminUserId: existing.verifiedByAdminUserId ?? 'system-seed',
            mergedIntoCatalogItemId: existing.mergedIntoCatalogItemId,
          };
        });

        await Promise.all([
          this.db.dogBreeds.bulkPut(DOG_BREEDS),
          this.db.ingredients.bulkPut(SEED_INGREDIENTS),
          this.db.catalogItems.bulkPut(mergedSeedCatalog),
          missingCompVersions.length > 0
            ? this.db.productCompositionVersions.bulkAdd(missingCompVersions)
            : Promise.resolve(),
          this.db.recipes.bulkPut(SEED_COMMUNITY_RECIPES),
          missingRecipeVersions.length > 0
            ? this.db.recipeVersions.bulkAdd(missingRecipeVersions)
            : Promise.resolve(),
        ]);
      },
    );

    try {
      globalThis.localStorage?.setItem(seedKey, seedVersion);
    } catch {
      // ignore
    }
  }

  // We record an offline mutation in the outbound sync tray using an idempotency key so duplicates never stack up.
  private async enqueueSync(
    entityTable: string,
    entityId: string,
    operation: SyncQueueItem['operation'],
    payload: unknown,
    idempotencyKey?: string,
  ): Promise<void> {
    const key = idempotencyKey ?? `${entityTable}:${entityId}:${Date.now()}:${Math.random().toString(36).slice(2, 7)}`;
    const existing = await this.db.syncQueue.where('idempotencyKey').equals(key).first();
    if (existing) {
      return;
    }
    syncQueueOrderSeq += 1;
    await this.db.syncQueue.add({
      id: makeId('sq'),
      idempotencyKey: key,
      entityTable,
      entityId,
      operation,
      payloadJson: JSON.stringify(payload),
      createdAt: `${nowIso()}#${String(syncQueueOrderSeq).padStart(8, '0')}`,
      attempts: 0,
      lastError: null,
    });
  }

  // ============================================================================
  // AUTH, LEGAL CONSENT & HOUSEHOLDS
  // ============================================================================

  async registerLocalUser(
    email: string,
    displayName: string,
    isSystemAdmin: boolean = false,
  ): Promise<AppUser> {
    const normalizedEmail = email.trim().toLowerCase();
    const existing = await this.db.users.where('email').equals(normalizedEmail).first();
    if (existing) {
      return existing;
    }

    const user: AppUser = {
      id: makeId('usr'),
      email: normalizedEmail,
      displayName: displayName.trim() || normalizedEmail.split('@')[0],
      isSystemAdmin,
      authMode: 'local',
      createdAt: nowIso(),
    };
    await this.db.users.add(user);
    return user;
  }

  // We save a cloud-verified user under their real Supabase ID, clearing any older offline stub sharing the same email.
  async upsertExternalUser(user: AppUser): Promise<AppUser> {
    const normalized: AppUser = {
      ...user,
      email: user.email.trim().toLowerCase(),
      displayName: user.displayName.trim() || user.email.trim().split('@')[0],
    };
    await this.db.transaction('rw', [this.db.users, this.db.syncQueue], async () => {
      const existingByEmail = await this.db.users
        .where('email')
        .equals(normalized.email)
        .first();
      if (existingByEmail && existingByEmail.id !== normalized.id) {
        await this.db.users.delete(existingByEmail.id);
      }
      await this.db.users.put(normalized);
      await this.enqueueSync('users', normalized.id, 'UPSERT', normalized, `user:${normalized.id}`);
    });
    return normalized;
  }

  async hasAcceptedCurrentConsent(userId: string): Promise<boolean> {
    const consent = await this.db.userLegalConsents
      .where('[userId+consentVersion]')
      .equals([userId, LEGAL_CONSENT_VERSION])
      .first();
    return Boolean(consent);
  }

  async getLatestConsent(userId: string): Promise<UserLegalConsent | null> {
    const list = await this.db.userLegalConsents.where('userId').equals(userId).toArray();
    if (list.length === 0) {
      return null;
    }
    return list.sort((a, b) => b.acceptedAt.localeCompare(a.acceptedAt))[0];
  }

  async requireLegalConsent(userId: string): Promise<void> {
    const ok = await this.hasAcceptedCurrentConsent(userId);
    if (!ok) {
      throw new Error('CONSENT_REQUIRED: Potvrďte nejprve souhlas s vyloučením právní odpovědnosti.');
    }
  }

  async acceptLegalConsent(userId: string, locale: LocaleCode = 'cs'): Promise<UserLegalConsent> {
    const existing = await this.db.userLegalConsents
      .where('[userId+consentVersion]')
      .equals([userId, LEGAL_CONSENT_VERSION])
      .first();
    if (existing) {
      return existing;
    }

    const consent: UserLegalConsent = {
      id: makeId('consent'),
      userId,
      consentVersion: LEGAL_CONSENT_VERSION,
      consentTextHash: `sha256-barfiq-waiver-${LEGAL_CONSENT_VERSION}-${locale}`,
      acceptedAt: nowIso(),
      locale,
      syncStatus: 'PENDING_UPLOAD',
    };

    await this.db.transaction('rw', [this.db.userLegalConsents, this.db.syncQueue], async () => {
      await this.db.userLegalConsents.add(consent);
      await this.enqueueSync('user_legal_consents', consent.id, 'UPSERT', consent, `consent:${userId}:${LEGAL_CONSENT_VERSION}`);
    });

    return consent;
  }

  async createHousehold(owner: AppUser, name: string): Promise<Household> {
    const ts = nowIso();
    const household: Household = {
      id: makeId('hh'),
      name: name.trim() || 'Moje domácnost',
      createdByUserId: owner.id,
      createdAt: ts,
      updatedAt: ts,
      version: 1,
      syncStatus: 'PENDING_UPLOAD',
    };

    const ownerMember: HouseholdMember = {
      id: makeId('hm'),
      householdId: household.id,
      userId: owner.id,
      userEmail: owner.email,
      displayName: owner.displayName,
      role: 'OWNER',
      joinedAt: ts,
      syncStatus: 'PENDING_UPLOAD',
    };

    // Every new household starts with Freezer, Fridge, and Pantry locations ready immediately.
    const defaultLocations: StorageLocation[] = [
      { id: makeId('loc'), householdId: household.id, name: 'Mrazák', locationType: 'FREEZER', syncStatus: 'PENDING_UPLOAD' },
      { id: makeId('loc'), householdId: household.id, name: 'Lednice', locationType: 'FRIDGE', syncStatus: 'PENDING_UPLOAD' },
      { id: makeId('loc'), householdId: household.id, name: 'Spíž', locationType: 'PANTRY', syncStatus: 'PENDING_UPLOAD' },
    ];

    await this.db.transaction(
      'rw',
      [this.db.households, this.db.householdMembers, this.db.storageLocations, this.db.syncQueue],
      async () => {
        await this.db.households.add(household);
        await this.db.householdMembers.add(ownerMember);
        await this.db.storageLocations.bulkAdd(defaultLocations);
        await this.enqueueSync('households', household.id, 'UPSERT', household);
        await this.enqueueSync('household_members', ownerMember.id, 'UPSERT', ownerMember);
        for (const loc of defaultLocations) {
          await this.enqueueSync('storage_locations', loc.id, 'UPSERT', loc);
        }
      },
    );

    return household;
  }

  async getUserHouseholds(userId: string): Promise<Array<{ household: Household; role: HouseholdRole }>> {
    const memberships = await this.db.householdMembers.where('userId').equals(userId).toArray();
    if (memberships.length === 0) {
      return [];
    }
    const households = await this.db.households.bulkGet(memberships.map((m) => m.householdId));
    const results: Array<{ household: Household; role: HouseholdRole }> = [];
    for (let i = 0; i < memberships.length; i += 1) {
      const hh = households[i];
      if (hh) {
        results.push({ household: hh, role: memberships[i].role });
      }
    }
    return results;
  }

  async requireHouseholdRole(
    householdId: string,
    userId: string,
    allowedRoles: HouseholdRole[],
  ): Promise<HouseholdMember> {
    const member = await this.db.householdMembers
      .where('[householdId+userId]')
      .equals([householdId, userId])
      .first();
    if (!member || !allowedRoles.includes(member.role)) {
      throw new Error('FORBIDDEN_ROLE: Nedostatečná oprávnění v domácnosti.');
    }
    return member;
  }

  async createInvitation(
    householdId: string,
    actorUserId: string,
    invitedEmail: string,
    role: Exclude<HouseholdRole, 'OWNER'>,
  ): Promise<HouseholdInvitation> {
    await this.requireHouseholdRole(householdId, actorUserId, ['OWNER', 'ADMIN']);

    // We draw 128 bits of cryptographically strong randomness so invite codes cannot be guessed.
    const randomBytes = new Uint8Array(16);
    crypto.getRandomValues(randomBytes);
    const tokenHex = Array.from(randomBytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
    const createdAt = nowIso();
    const expiresAt = new Date(Date.parse(createdAt) + 7 * 24 * 60 * 60 * 1000).toISOString();

    const invitation: HouseholdInvitation = {
      id: makeId('inv'),
      householdId,
      invitedEmail: invitedEmail.trim().toLowerCase(),
      role,
      inviteCode: `BARF-${tokenHex}`,
      status: 'PENDING',
      createdByUserId: actorUserId,
      createdAt,
      expiresAt,
      syncStatus: 'PENDING_UPLOAD',
    };
    await this.db.invitations.add(invitation);
    await this.enqueueSync('invitations', invitation.id, 'UPSERT', invitation);
    return invitation;
  }

  async acceptInvitation(inviteCode: string, user: AppUser): Promise<HouseholdMember> {
    const invite = await this.db.invitations.where('inviteCode').equals(inviteCode.trim().toUpperCase()).first();
    if (!invite || invite.status !== 'PENDING') {
      throw new Error('Neplatný nebo již použitý zvací kód.');
    }
    if (invite.expiresAt && Date.parse(invite.expiresAt) <= Date.now()) {
      await this.db.invitations.update(invite.id, { status: 'EXPIRED' });
      throw new Error('Platnost zvacího kódu již vypršela.');
    }
    if (invite.invitedEmail.trim().toLowerCase() !== user.email.trim().toLowerCase()) {
      throw new Error('Tento zvací kód je určen pro jinou e-mailovou adresu.');
    }

    const existing = await this.db.householdMembers
      .where('[householdId+userId]')
      .equals([invite.householdId, user.id])
      .first();
    if (existing) {
      return existing;
    }

    const member: HouseholdMember = {
      id: makeId('hm'),
      householdId: invite.householdId,
      userId: user.id,
      userEmail: user.email,
      displayName: user.displayName,
      role: invite.role,
      joinedAt: nowIso(),
      syncStatus: 'PENDING_UPLOAD',
    };

    await this.db.transaction('rw', [this.db.invitations, this.db.householdMembers, this.db.syncQueue], async () => {
      await this.db.invitations.update(invite.id, { status: 'ACCEPTED', syncStatus: 'PENDING_UPLOAD' });
      await this.db.householdMembers.add(member);
      // We place both the accepted invite and the new member into the outbound tray so the cloud stays in step.
      await this.enqueueSync('invitations', invite.id, 'UPSERT', { ...invite, status: 'ACCEPTED' });
      await this.enqueueSync('household_members', member.id, 'UPSERT', member);
    });

    return member;
  }

  async updateMemberRole(
    householdId: string,
    actorUserId: string,
    targetMemberId: string,
    nextRole: HouseholdRole,
  ): Promise<void> {
    await this.requireHouseholdRole(householdId, actorUserId, ['OWNER']);
    const target = await this.db.householdMembers.get(targetMemberId);
    if (!target || target.householdId !== householdId) {
      throw new Error('Člen domácnosti nebyl nalezen.');
    }
    const updated: HouseholdMember = {
      ...target,
      role: nextRole,
      syncStatus: 'PENDING_UPLOAD',
    };
    await this.db.transaction('rw', [this.db.householdMembers, this.db.syncQueue], async () => {
      await this.db.householdMembers.put(updated);
      await this.enqueueSync('household_members', updated.id, 'UPSERT', updated);
    });
  }

  // ============================================================================
  // CATALOG CONTEXT, DOGS, PROFILE VERSIONS & RESTRICTIONS
  // ============================================================================

  async buildEligibilityContext(householdId: string): Promise<EligibilityCatalogContext> {
    const [ingredients, catalogItems, compVersions, recipeVersions, stockLots] = await Promise.all([
      this.db.ingredients.toArray(),
      this.db.catalogItems.toArray(),
      this.db.productCompositionVersions.toArray(),
      this.db.recipeVersions.toArray(),
      this.db.stockLots.where('householdId').equals(householdId).toArray(),
    ]);

    return {
      ingredientsById: Object.fromEntries(ingredients.map((i) => [i.id, i])),
      catalogItemsById: Object.fromEntries(catalogItems.map((c) => [c.id, c])),
      compositionVersionsById: Object.fromEntries(compVersions.map((v) => [v.id, v])),
      recipeVersionsById: Object.fromEntries(recipeVersions.map((v) => [v.id, v])),
      stockLotsById: Object.fromEntries(stockLots.map((l) => [l.id, l])),
    };
  }

  async createDog(actorUserId: string, input: CreateDogInput): Promise<Dog> {
    await this.requireLegalConsent(actorUserId);
    await this.requireHouseholdRole(input.householdId, actorUserId, ['OWNER', 'ADMIN', 'MEMBER']);

    const ts = nowIso();
    const dog: Dog = {
      id: makeId('dog'),
      householdId: input.householdId,
      name: input.name.trim(),
      breedId: input.breedId,
      sex: input.sex,
      birthDate: input.birthDate,
      isNeutered: input.isNeutered,
      photoDataUrl: input.photoDataUrl ?? null,
      photoStoragePath: input.photoStoragePath ?? null,
      currentWeightKg: input.currentWeightKg,
      targetWeightKg: input.targetWeightKg,
      lifeStage: input.lifeStage,
      activityLevel: input.activityLevel,
      bcs: input.bcs,
      mcs: input.mcs,
      mealsPerDay: Math.max(1, input.mealsPerDay || 2),
      dietStyle: input.dietStyle ?? 'BARF_CLASSIC',
      monoproteinSource: input.monoproteinSource ?? null,
      mealSlotRoutines: input.mealSlotRoutines ?? [],
      customMusclePct: input.customMusclePct ?? null,
      customBonePct: input.customBonePct ?? null,
      customLiverPct: input.customLiverPct ?? null,
      customSecretingOrganPct: input.customSecretingOrganPct ?? null,
      customPlantPct: input.customPlantPct ?? null,
      customDailyKcalOverride: input.customDailyKcalOverride ?? null,
      isActive: true,
      createdAt: ts,
      updatedAt: ts,
      version: 1,
      syncStatus: 'PENDING_UPLOAD',
    };

    const needs = calculateDogNutritionalNeeds(dog, ts.slice(0, 10));
    const v1: DogProfileVersion = {
      id: makeId('dpv'),
      dogId: dog.id,
      householdId: dog.householdId,
      versionNumber: 1,
      weightKg: dog.currentWeightKg,
      targetWeightKg: dog.targetWeightKg,
      lifeStage: dog.lifeStage,
      activityLevel: dog.activityLevel,
      bcs: dog.bcs,
      mcs: dog.mcs,
      isNeutered: dog.isNeutered,
      calculatedMerKcal: needs.merKcal,
      calculatedDailyGrams: needs.dailyFoodGrams,
      dietStyle: dog.dietStyle,
      monoproteinSource: dog.monoproteinSource,
      mealSlotRoutines: dog.mealSlotRoutines,
      customMusclePct: dog.customMusclePct ?? null,
      customBonePct: dog.customBonePct ?? null,
      customLiverPct: dog.customLiverPct ?? null,
      customSecretingOrganPct: dog.customSecretingOrganPct ?? null,
      customPlantPct: dog.customPlantPct ?? null,
      customDailyKcalOverride: dog.customDailyKcalOverride ?? null,
      recordedAt: ts,
      syncStatus: 'PENDING_UPLOAD',
    };

    const initialWeight: WeightRecord = {
      id: makeId('wt'),
      householdId: dog.householdId,
      dogId: dog.id,
      recordedAt: ts,
      weightKg: dog.currentWeightKg,
      bcs: dog.bcs,
      mcs: dog.mcs,
      notes: 'Výchozí profil psa',
      syncStatus: 'PENDING_UPLOAD',
    };

    await this.db.transaction(
      'rw',
      [this.db.dogs, this.db.dogProfileVersions, this.db.weightRecords, this.db.syncQueue],
      async () => {
        await this.db.dogs.add(dog);
        await this.db.dogProfileVersions.add(v1);
        await this.db.weightRecords.add(initialWeight);
        // We send the dog first, then its initial snapshot and starting weight so cloud links stay valid.
        await this.enqueueSync('dogs', dog.id, 'UPSERT', dog);
        await this.enqueueSync('dog_profile_versions', v1.id, 'UPSERT', v1);
        await this.enqueueSync('weight_records', initialWeight.id, 'UPSERT', initialWeight);
      },
    );

    return dog;
  }

  async updateDog(
    actorUserId: string,
    dogId: string,
    patch: Partial<Omit<Dog, 'id' | 'householdId' | 'createdAt'>>,
  ): Promise<Dog> {
    await this.requireLegalConsent(actorUserId);
    const existing = await this.db.dogs.get(dogId);
    if (!existing) {
      throw new Error('Pes nebyl nalezen.');
    }
    await this.requireHouseholdRole(existing.householdId, actorUserId, ['OWNER', 'ADMIN', 'MEMBER']);

    const ts = nowIso();
    const updated: Dog = {
      ...existing,
      ...patch,
      version: existing.version + 1,
      updatedAt: ts,
      syncStatus: 'PENDING_UPLOAD',
    };

    const needs = calculateDogNutritionalNeeds(updated, ts.slice(0, 10));
    const versionCount = await this.db.dogProfileVersions.where('dogId').equals(dogId).count();
    const nextVersion: DogProfileVersion = {
      id: makeId('dpv'),
      dogId,
      householdId: updated.householdId,
      versionNumber: versionCount + 1,
      weightKg: updated.currentWeightKg,
      targetWeightKg: updated.targetWeightKg,
      lifeStage: updated.lifeStage,
      activityLevel: updated.activityLevel,
      bcs: updated.bcs,
      mcs: updated.mcs,
      isNeutered: updated.isNeutered,
      calculatedMerKcal: needs.merKcal,
      calculatedDailyGrams: needs.dailyFoodGrams,
      dietStyle: updated.dietStyle,
      monoproteinSource: updated.monoproteinSource,
      mealSlotRoutines: updated.mealSlotRoutines,
      customMusclePct: updated.customMusclePct ?? null,
      customBonePct: updated.customBonePct ?? null,
      customLiverPct: updated.customLiverPct ?? null,
      customSecretingOrganPct: updated.customSecretingOrganPct ?? null,
      customPlantPct: updated.customPlantPct ?? null,
      customDailyKcalOverride: updated.customDailyKcalOverride ?? null,
      recordedAt: ts,
      syncStatus: 'PENDING_UPLOAD',
    };

    await this.db.transaction(
      'rw',
      [this.db.dogs, this.db.dogProfileVersions, this.db.syncQueue],
      async () => {
        await this.db.dogs.put(updated);
        await this.db.dogProfileVersions.add(nextVersion);
        await this.enqueueSync('dogs', updated.id, 'UPSERT', updated);
        await this.enqueueSync('dog_profile_versions', nextVersion.id, 'UPSERT', nextVersion);
      },
    );

    return updated;
  }

  // Whenever an allergy or intolerance is added or removed, we immediately flag affected future meal plans for review.
  private async reevaluateDogFuturePlans(householdId: string, dogId: string): Promise<string[]> {
    const [restrictions, plans, meals, ctx] = await Promise.all([
      this.db.dogRestrictions.where('dogId').equals(dogId).toArray(),
      this.db.mealPlans.where('dogId').equals(dogId).toArray(),
      this.db.plannedMeals.where('dogId').equals(dogId).toArray(),
      this.buildEligibilityContext(householdId),
    ]);

    const todayIso = nowIso().slice(0, 10);
    const result = evaluatePlansAfterRestrictionChange(plans, meals, restrictions, ctx, todayIso);

    await this.db.transaction('rw', [this.db.mealPlans, this.db.plannedMeals, this.db.syncQueue], async () => {
      const ts = nowIso();
      for (const planId of result.flaggedPlanIds) {
        const existingPlan = await this.db.mealPlans.get(planId);
        if (!existingPlan) continue;
        const updatedPlan: MealPlan = {
          ...existingPlan,
          status: 'NEEDS_REVIEW',
          reviewReason: 'Změna alergií nebo omezení psa vyžaduje revizi jídelníčku.',
          updatedAt: ts,
          syncStatus: 'PENDING_UPLOAD',
        };
        await this.db.mealPlans.put(updatedPlan);
        await this.enqueueSync('meal_plans', updatedPlan.id, 'UPSERT', updatedPlan);
      }
      for (const mealId of result.flaggedMealIds) {
        const existingMeal = await this.db.plannedMeals.get(mealId);
        if (!existingMeal) continue;
        const updatedMeal: PlannedMeal = {
          ...existingMeal,
          needsReview: true,
          reviewReason: result.reasonsByMealId[mealId] ?? 'Konflikt s omezením psa',
        };
        await this.db.plannedMeals.put(updatedMeal);
        await this.enqueueSync('planned_meals', updatedMeal.id, 'UPSERT', updatedMeal);
      }
    });

    return result.flaggedPlanIds;
  }

  async addDogRestriction(
    actorUserId: string,
    input: Omit<DogRestriction, 'id' | 'createdAt' | 'updatedAt' | 'syncStatus'>,
  ): Promise<{ restriction: DogRestriction; flaggedPlanIds: string[] }> {
    await this.requireLegalConsent(actorUserId);
    await this.requireHouseholdRole(input.householdId, actorUserId, ['OWNER', 'ADMIN', 'MEMBER']);

    const ts = nowIso();
    const restriction: DogRestriction = {
      ...input,
      id: makeId('rest'),
      createdAt: ts,
      updatedAt: ts,
      syncStatus: 'PENDING_UPLOAD',
    };

    await this.db.dogRestrictions.add(restriction);
    await this.enqueueSync('dog_restrictions', restriction.id, 'UPSERT', restriction);
    const flaggedPlanIds = await this.reevaluateDogFuturePlans(input.householdId, input.dogId);
    return { restriction, flaggedPlanIds };
  }

  async deleteDogRestriction(actorUserId: string, restrictionId: string): Promise<void> {
    await this.requireLegalConsent(actorUserId);
    const existing = await this.db.dogRestrictions.get(restrictionId);
    if (!existing) {
      return;
    }
    await this.requireHouseholdRole(existing.householdId, actorUserId, ['OWNER', 'ADMIN', 'MEMBER']);
    await this.db.dogRestrictions.delete(restrictionId);
    await this.enqueueSync('dog_restrictions', restrictionId, 'DELETE', { id: restrictionId });
    await this.reevaluateDogFuturePlans(existing.householdId, existing.dogId);
  }

  // ============================================================================
  // STOCK, RECIPES & FREEZER BATCHING
  // ============================================================================

  async addStockLot(
    actorUserId: string,
    input: Omit<
      StockLot,
      'id' | 'remainingGrams' | 'remainingPortions' | 'updatedAt' | 'version' | 'syncStatus'
    >,
  ): Promise<StockLot> {
    await this.requireLegalConsent(actorUserId);
    await this.requireHouseholdRole(input.householdId, actorUserId, ['OWNER', 'ADMIN', 'MEMBER']);

    const ts = nowIso();
    const lot: StockLot = {
      ...input,
      id: makeId('lot'),
      remainingGrams: input.initialGrams,
      remainingPortions: Math.max(1, input.initialPortions),
      updatedAt: ts,
      version: 1,
      syncStatus: 'PENDING_UPLOAD',
    };

    await this.db.transaction(
      'rw',
      [this.db.stockLots, this.db.stockTransactions, this.db.syncQueue],
      async () => {
        const stockTx: StockTransaction = {
          id: makeId('stx'),
          householdId: lot.householdId,
          stockLotId: lot.id,
          idempotencyKey: `add-${lot.id}`,
          transactionType: 'MANUAL_ADD',
          deltaGrams: lot.initialGrams,
          deltaPortions: lot.initialPortions,
          feedingEventId: null,
          createdByUserId: actorUserId,
          createdAt: ts,
          syncStatus: 'PENDING_UPLOAD',
        };
        await this.db.stockLots.add(lot);
        await this.db.stockTransactions.add(stockTx);
        await this.enqueueSync('stock_lots', lot.id, 'UPSERT', lot);
        await this.enqueueSync('stock_transactions', stockTx.id, 'UPSERT', stockTx, stockTx.idempotencyKey);
      },
    );

    return lot;
  }

  // We subtract grams from an existing stock lot in one atomic vault transaction,
  // releasing any excess ACTIVE reservations and flagging affected future meal plans for review
  // while leaving historical feeding snapshots and CONSUMED locks completely untouched.
  async adjustStockLotGrams(
    actorUserId: string,
    input: {
      householdId: string;
      stockLotId: string;
      deductGrams: number;
      idempotencyKey?: string;
    },
  ): Promise<{
    lot: StockLot;
    transaction: StockTransaction;
    releasedReservationCount: number;
    flaggedPlanIds: string[];
    wasDuplicateReplay: boolean;
  }> {
    await this.requireLegalConsent(actorUserId);
    await this.requireHouseholdRole(input.householdId, actorUserId, ['OWNER', 'ADMIN', 'MEMBER']);

    const parsed = StockAdjustmentInputSchema.safeParse({
      stockLotId: input.stockLotId,
      deductGrams: input.deductGrams,
      idempotencyKey: input.idempotencyKey,
    });
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message ?? 'Neplatné množství k odečtení.');
    }

    const deductGrams = Math.round(parsed.data.deductGrams * 10) / 10;
    const txKey =
      parsed.data.idempotencyKey ??
      `adjust:${input.stockLotId}:${deductGrams}:${Date.now()}:${Math.random().toString(36).slice(2, 6)}`;

    let updatedLot!: StockLot;
    let recordedTx!: StockTransaction;
    let releasedReservationCount = 0;
    const flaggedPlanSet = new Set<string>();
    let wasDuplicateReplay = false;

    await this.db.transaction(
      'rw',
      [
        this.db.stockLots,
        this.db.stockTransactions,
        this.db.stockReservations,
        this.db.mealPlans,
        this.db.plannedMeals,
        this.db.syncQueue,
      ],
      async () => {
        const existingTx = await this.db.stockTransactions
          .where('idempotencyKey')
          .equals(txKey)
          .first();
        const lot = await this.db.stockLots.get(input.stockLotId);
        if (!lot || lot.householdId !== input.householdId) {
          throw new Error('Skladová šarže nebyla nalezena.');
        }

        if (existingTx) {
          updatedLot = lot;
          recordedTx = existingTx;
          wasDuplicateReplay = true;
          return;
        }

        if (deductGrams > lot.remainingGrams + 1e-6) {
          throw new Error(
            `Nelze odečíst ${deductGrams} g; ve skladu zbývá pouze ${lot.remainingGrams} g.`,
          );
        }

        const ts = nowIso();
        const todayIso = ts.slice(0, 10);
        const nextRemainingGrams = Math.max(
          0,
          Math.round((lot.remainingGrams - deductGrams) * 10) / 10,
        );
        const gramsPerPortion = lot.initialGrams / Math.max(1, lot.initialPortions);
        const nextRemainingPortions =
          nextRemainingGrams <= 0
            ? 0
            : Math.max(1, Math.round(nextRemainingGrams / Math.max(1, gramsPerPortion)));
        const portionsRemoved = Math.max(0, lot.remainingPortions - nextRemainingPortions);

        recordedTx = {
          id: makeId('stx'),
          householdId: lot.householdId,
          stockLotId: lot.id,
          idempotencyKey: txKey,
          transactionType: 'ADJUSTMENT',
          deltaGrams: -deductGrams,
          deltaPortions: -portionsRemoved,
          feedingEventId: null,
          createdByUserId: actorUserId,
          createdAt: ts,
          syncStatus: 'PENDING_UPLOAD',
        };

        updatedLot = {
          ...lot,
          remainingGrams: nextRemainingGrams,
          remainingPortions: nextRemainingPortions,
          version: lot.version + 1,
          updatedAt: ts,
          syncStatus: 'PENDING_UPLOAD',
        };

        await this.db.stockLots.put(updatedLot);
        await this.db.stockTransactions.add(recordedTx);
        await this.enqueueSync('stock_lots', updatedLot.id, 'UPSERT', updatedLot);
        await this.enqueueSync(
          'stock_transactions',
          recordedTx.id,
          'UPSERT',
          recordedTx,
          recordedTx.idempotencyKey,
        );

        // Check ACTIVE reservations on this lot and release any that exceed the new remaining weight.
        const activeLocks = await this.db.stockReservations
          .where('stockLotId')
          .equals(lot.id)
          .filter((r) => r.status === 'ACTIVE')
          .toArray();

        const totalActiveReserved = activeLocks.reduce((sum, r) => sum + r.reservedGrams, 0);
        if (totalActiveReserved > nextRemainingGrams + 1e-6) {
          // Release newest locks first (or all locks when remainingGrams hits 0) until active locks fit remaining stock.
          const sortedLocks = [...activeLocks].sort((a, b) =>
            b.createdAt.localeCompare(a.createdAt),
          );
          let remainingReserved = totalActiveReserved;
          const affectedMealIds = new Set<string>();
          const affectedPlanIds = new Set<string>();

          for (const lock of sortedLocks) {
            if (nextRemainingGrams > 0 && remainingReserved <= nextRemainingGrams + 1e-6) {
              break;
            }
            const releasedLock: StockReservation = {
              ...lock,
              status: 'RELEASED',
              syncStatus: 'PENDING_UPLOAD',
            };
            await this.db.stockReservations.put(releasedLock);
            await this.enqueueSync(
              'stock_reservations',
              releasedLock.id,
              'UPSERT',
              releasedLock,
              `stock-adjust-release:${releasedLock.id}:${txKey}`,
            );
            remainingReserved = Math.max(0, remainingReserved - lock.reservedGrams);
            releasedReservationCount += 1;
            affectedPlanIds.add(lock.mealPlanId);
            if (lock.plannedMealId) {
              affectedMealIds.add(lock.plannedMealId);
            }
          }

          for (const mealId of affectedMealIds) {
            const existingMeal = await this.db.plannedMeals.get(mealId);
            if (!existingMeal || existingMeal.plannedDate.slice(0, 10) < todayIso) {
              continue;
            }
            const updatedMeal: PlannedMeal = {
              ...existingMeal,
              needsReview: true,
              reviewReason: 'Zásoba byla ručně upravena nebo odebrána ze skladu.',
            };
            await this.db.plannedMeals.put(updatedMeal);
            await this.enqueueSync('planned_meals', updatedMeal.id, 'UPSERT', updatedMeal);
          }

          for (const planId of affectedPlanIds) {
            const existingPlan = await this.db.mealPlans.get(planId);
            if (
              !existingPlan ||
              existingPlan.status === 'ARCHIVED' ||
              existingPlan.endDate.slice(0, 10) < todayIso
            ) {
              continue;
            }
            const updatedPlan: MealPlan = {
              ...existingPlan,
              status: 'NEEDS_REVIEW',
              reviewReason: 'Změna nebo odebrání zásoby uvolnilo rezervaci jídelníčku.',
              version: existingPlan.version + 1,
              updatedAt: ts,
              syncStatus: 'PENDING_UPLOAD',
            };
            await this.db.mealPlans.put(updatedPlan);
            await this.enqueueSync('meal_plans', updatedPlan.id, 'UPSERT', updatedPlan);
            flaggedPlanSet.add(updatedPlan.id);
          }
        }
      },
    );

    return {
      lot: updatedLot,
      transaction: recordedTx,
      releasedReservationCount,
      flaggedPlanIds: Array.from(flaggedPlanSet),
      wasDuplicateReplay,
    };
  }

  // We remove a full stock lot from active inventory by zeroing its remaining weight inside one atomic transaction,
  // avoiding Postgres ON DELETE CASCADE on historical stock_transactions and CONSUMED reservations.
  async removeStockLot(
    actorUserId: string,
    input: {
      householdId: string;
      stockLotId: string;
      idempotencyKey?: string;
    },
  ): Promise<{
    lot: StockLot;
    transaction: StockTransaction;
    releasedReservationCount: number;
    flaggedPlanIds: string[];
    wasDuplicateReplay: boolean;
  }> {
    await this.requireLegalConsent(actorUserId);
    await this.requireHouseholdRole(input.householdId, actorUserId, ['OWNER', 'ADMIN', 'MEMBER']);

    const lot = await this.db.stockLots.get(input.stockLotId);
    if (!lot || lot.householdId !== input.householdId) {
      throw new Error('Skladová šarže nebyla nalezena.');
    }

    return this.adjustStockLotGrams(actorUserId, {
      householdId: input.householdId,
      stockLotId: input.stockLotId,
      deductGrams: lot.remainingGrams,
      idempotencyKey: input.idempotencyKey ?? `remove:${lot.id}:${lot.version}`,
    });
  }

  // We query household stock together with active reservation locks so planners see exact unreserved grams.
  async getUnreservedStockLots(
    householdId: string,
  ): Promise<Array<{ lot: StockLot; reservedGrams: number; availableGrams: number }>> {
    const [lots, activeReservations] = await Promise.all([
      this.db.stockLots
        .where('householdId')
        .equals(householdId)
        .filter((l) => l.remainingGrams > 0)
        .toArray(),
      this.db.stockReservations
        .where('householdId')
        .equals(householdId)
        .filter((r) => r.status === 'ACTIVE')
        .toArray(),
    ]);

    return lots.map((lot) => {
      const availableGrams = computeAvailableStockGrams(lot, activeReservations);
      const reservedGrams = Math.max(0, Math.round((lot.remainingGrams - availableGrams) * 10) / 10);
      return { lot, reservedGrams, availableGrams };
    });
  }

  // We place an atomic real-time lock on a stock pack, rejecting any attempt to reserve past AvailableStock.
  async reserveStockLotManually(
    actorUserId: string,
    input: {
      householdId: string;
      stockLotId: string;
      mealPlanId: string;
      plannedMealId?: string | null;
      dogId: string;
      grams: number;
      lockToken?: string;
    },
  ): Promise<StockReservation> {
    await this.requireLegalConsent(actorUserId);
    await this.requireHouseholdRole(input.householdId, actorUserId, ['OWNER', 'ADMIN', 'MEMBER']);

    const grams = Math.round(input.grams * 10) / 10;
    if (grams <= 0) {
      throw new Error('Rezervované množství musí být kladné.');
    }

    const ts = nowIso();
    const lockToken = input.lockToken ?? `lock:${input.mealPlanId}:${input.stockLotId}:${Date.now()}`;
    let created!: StockReservation;

    await this.db.transaction(
      'rw',
      [this.db.stockLots, this.db.stockReservations, this.db.syncQueue],
      async () => {
        const lot = await this.db.stockLots.get(input.stockLotId);
        if (!lot || lot.householdId !== input.householdId) {
          throw new Error('Skladová šarže nebyla nalezena.');
        }
        const activeLocks = await this.db.stockReservations
          .where('stockLotId')
          .equals(lot.id)
          .filter((r) => r.status === 'ACTIVE')
          .toArray();

        const available = computeAvailableStockGrams(lot, activeLocks);
        if (grams > available + 1e-6) {
          throw new Error(
            `STOCK_RESERVATION_CONFLICT: Požadováno ${grams} g, ale k dispozici je pouze ${available} g bez rezervace.`,
          );
        }

        const exp = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
        created = {
          id: makeId('sres'),
          householdId: input.householdId,
          stockLotId: lot.id,
          mealPlanId: input.mealPlanId,
          plannedMealId: input.plannedMealId ?? null,
          dogId: input.dogId,
          reservedGrams: grams,
          status: 'ACTIVE',
          lockToken,
          createdAt: ts,
          expiresAt: exp,
          syncStatus: 'PENDING_UPLOAD',
        };
        await this.db.stockReservations.add(created);
        await this.enqueueSync('stock_reservations', created.id, 'RESERVE_STOCK', created, lockToken);
      },
    );

    return created;
  }

  // We free every active stock lock held by a meal plan so other dogs or new schedules can immediately use those packs.
  async releasePlanReservations(actorUserId: string, mealPlanId: string): Promise<number> {
    await this.requireLegalConsent(actorUserId);
    const plan = await this.db.mealPlans.get(mealPlanId);
    if (!plan) {
      return 0;
    }
    await this.requireHouseholdRole(plan.householdId, actorUserId, ['OWNER', 'ADMIN', 'MEMBER']);

    const active = await this.db.stockReservations
      .where('mealPlanId')
      .equals(mealPlanId)
      .filter((r) => r.status === 'ACTIVE')
      .toArray();

    await this.db.transaction('rw', [this.db.stockReservations, this.db.syncQueue], async () => {
      for (const lock of active) {
        await this.db.stockReservations.update(lock.id, {
          status: 'RELEASED',
          syncStatus: 'PENDING_UPLOAD',
        });
      }
      if (active.length > 0) {
        await this.enqueueSync(
          'stock_reservations',
          mealPlanId,
          'RELEASE_PLAN_RESERVATIONS',
          { p_household_id: plan.householdId, p_meal_plan_id: mealPlanId },
        );
      }
    });

    return active.length;
  }

  async createRecipe(
    actorUserId: string,
    input: {
      householdId: string;
      name: string;
      description: string;
      lines: RecipeLine[];
      yieldGrams: number;
      defaultPortions: number;
      isPublicCommunity?: boolean;
    },
  ): Promise<{ recipe: Recipe; version: RecipeVersion }> {
    await this.requireLegalConsent(actorUserId);
    await this.requireHouseholdRole(input.householdId, actorUserId, ['OWNER', 'ADMIN', 'MEMBER']);

    const ts = nowIso();
    const recipeId = makeId('rec');
    const versionId = makeId('recv');
    const rawTotalGrams = input.lines.reduce((sum, l) => sum + Math.max(0, l.grams), 0);

    const version: RecipeVersion = {
      id: versionId,
      recipeId,
      versionNumber: 1,
      lines: input.lines,
      rawTotalGrams,
      yieldGrams: Math.max(1, input.yieldGrams || rawTotalGrams),
      defaultPortions: Math.max(1, input.defaultPortions || 1),
      notes: input.description,
      createdAt: ts,
      syncStatus: 'PENDING_UPLOAD',
    };

    const recipe: Recipe = {
      id: recipeId,
      householdId: input.householdId,
      name: input.name.trim(),
      description: input.description.trim(),
      activeVersionId: versionId,
      isPublicCommunity: Boolean(input.isPublicCommunity),
      createdByUserId: actorUserId,
      createdAt: ts,
      updatedAt: ts,
      syncStatus: 'PENDING_UPLOAD',
    };

    await this.db.transaction('rw', [this.db.recipes, this.db.recipeVersions, this.db.syncQueue], async () => {
      await this.db.recipes.add(recipe);
      await this.db.recipeVersions.add(version);
      await this.enqueueSync('recipes', recipe.id, 'UPSERT', recipe);
      await this.enqueueSync('recipe_versions', version.id, 'UPSERT', version);
    });

    return { recipe, version };
  }

  async updateRecipeLines(
    actorUserId: string,
    recipeId: string,
    lines: RecipeLine[],
    yieldGrams: number,
    defaultPortions: number,
    notes: string,
  ): Promise<RecipeVersion> {
    await this.requireLegalConsent(actorUserId);
    const recipe = await this.db.recipes.get(recipeId);
    if (!recipe || !recipe.householdId) {
      throw new Error('Recept nelze upravit.');
    }
    await this.requireHouseholdRole(recipe.householdId, actorUserId, ['OWNER', 'ADMIN', 'MEMBER']);
    const prev = await this.db.recipeVersions.get(recipe.activeVersionId);
    if (!prev) {
      throw new Error('Předchozí verze receptu chybí.');
    }

    const ts = nowIso();
    const next = createNextRecipeVersion(prev, {
      id: makeId('recv'),
      lines,
      yieldGrams,
      defaultPortions,
      notes,
      createdAt: ts,
    });

    await this.db.transaction('rw', [this.db.recipes, this.db.recipeVersions, this.db.syncQueue], async () => {
      const updatedRecipe: Recipe = {
        ...recipe,
        activeVersionId: next.id,
        updatedAt: ts,
        syncStatus: 'PENDING_UPLOAD',
      };
      await this.db.recipeVersions.add(next);
      await this.db.recipes.put(updatedRecipe);
      await this.enqueueSync('recipe_versions', next.id, 'UPSERT', next);
      await this.enqueueSync('recipes', updatedRecipe.id, 'UPSERT', updatedRecipe);
    });

    return next;
  }

  async produceRecipeBatch(
    actorUserId: string,
    input: {
      householdId: string;
      recipeId: string;
      storageLocationId: string;
      locationType: StorageLocationType;
      actualYieldGrams: number;
      portionCount: number;
      batchCode: string;
      preparedAt: string;
      expiresAt: string;
    },
  ): Promise<{ lot: StockLot; gramsPerPortion: number }> {
    await this.requireLegalConsent(actorUserId);
    await this.requireHouseholdRole(input.householdId, actorUserId, ['OWNER', 'ADMIN', 'MEMBER']);

    const recipe = await this.db.recipes.get(input.recipeId);
    if (!recipe) {
      throw new Error('Recept nebyl nalezen.');
    }
    const rv = await this.db.recipeVersions.get(recipe.activeVersionId);
    if (!rv) {
      throw new Error('Verze receptu nebyla nalezena.');
    }

    const summary = calculateBatchPortions(
      rv.rawTotalGrams,
      input.actualYieldGrams,
      input.portionCount,
    );

    const lot = await this.addStockLot(actorUserId, {
      householdId: input.householdId,
      storageLocationId: input.storageLocationId,
      locationType: input.locationType,
      refKind: 'RECIPE_VERSION',
      refId: rv.id,
      label: `${recipe.name} (${summary.portionCount}x ${summary.gramsPerPortion} g)`,
      batchCode: input.batchCode.trim(),
      initialGrams: summary.actualYieldGrams,
      initialPortions: summary.portionCount,
      preparedAt: input.preparedAt,
      expiresAt: input.expiresAt,
    });

    return { lot, gramsPerPortion: summary.gramsPerPortion };
  }

  async copyCommunityRecipeToHousehold(
    actorUserId: string,
    communityRecipeId: string,
    householdId: string,
  ): Promise<Recipe> {
    await this.requireLegalConsent(actorUserId);
    const source = await this.db.recipes.get(communityRecipeId);
    if (!source) {
      throw new Error('Komunitní recept nebyl nalezen.');
    }
    const sourceVersion = await this.db.recipeVersions.get(source.activeVersionId);
    if (!sourceVersion) {
      throw new Error('Verze komunitního receptu nebyla nalezena.');
    }
    const created = await this.createRecipe(actorUserId, {
      householdId,
      name: `${source.name} (kopie)`,
      description: source.description,
      lines: sourceVersion.lines.map((l) => ({ ...l, id: makeId('rl') })),
      yieldGrams: sourceVersion.yieldGrams,
      defaultPortions: sourceVersion.defaultPortions,
      isPublicCommunity: false,
    });
    return created.recipe;
  }

  // ============================================================================
  // FEEDING LOG, IMMUTABLE SNAPSHOT & IDEMPOTENT STOCK DEDUCTION (DoD #8)
  // ============================================================================

  async logFeedingEvent(
    actorUserId: string,
    input: LogFeedingInput,
  ): Promise<{ event: FeedingEvent; snapshot: FeedingSnapshot; wasDuplicateReplay: boolean }> {
    await this.requireLegalConsent(actorUserId);
    await this.requireHouseholdRole(input.householdId, actorUserId, ['OWNER', 'ADMIN', 'MEMBER']);

    const clientOpId = input.clientOperationId?.trim() || makeId('op');

    // Idempotency gate: if this offline operation key was already stored, return the original record with ZERO extra stock deduction!
    const existingEvent = await this.db.feedingEvents
      .where('clientOperationId')
      .equals(clientOpId)
      .first();
    if (existingEvent) {
      const existingSnap = await this.db.feedingSnapshots
        .where('feedingEventId')
        .equals(existingEvent.id)
        .first();
      if (existingSnap) {
        return { event: existingEvent, snapshot: existingSnap, wasDuplicateReplay: true };
      }
    }

    const [restrictions, ctx, latestVersion] = await Promise.all([
      this.db.dogRestrictions.where('dogId').equals(input.dogId).toArray(),
      this.buildEligibilityContext(input.householdId),
      this.db.dogProfileVersions
        .where('dogId')
        .equals(input.dogId)
        .toArray()
        .then((arr) => arr.sort((a, b) => b.versionNumber - a.versionNumber)[0] ?? null),
    ]);

    // Determine worst-case eligibility verdict across all fed items at this moment in time.
    let worstStatus: EligibilityStatus = 'SUITABLE';
    for (const item of input.items) {
      const verdict = checkEligibility(item.refKind, item.refId, restrictions, ctx);
      if (verdict.status === 'FORBIDDEN') {
        worstStatus = 'FORBIDDEN';
      } else if (verdict.status === 'CANNOT_VERIFY' && worstStatus !== 'FORBIDDEN') {
        worstStatus = 'CANNOT_VERIFY';
      } else if (verdict.status === 'PREFERENCE_ONLY' && worstStatus === 'SUITABLE') {
        worstStatus = 'PREFERENCE_ONLY';
      }
    }

    const quantifiedItems = input.items.map((i) => ({
      refKind: i.refKind,
      refId: i.refId,
      grams: i.grams,
    }));
    const nutritionSummary = aggregateMealNutrients(quantifiedItems, ctx);
    const provenance = extractMealProvenance(quantifiedItems, ctx);

    const nutrientsKnownTotal = {} as Record<NutrientKey, number>;
    const nutrientsUnknownKeys: NutrientKey[] = [];
    const nutrientsCompletelyUnknownKeys: NutrientKey[] = [];

    for (const key of ALL_NUTRIENT_KEYS) {
      const entry = nutritionSummary.nutrients[key];
      nutrientsKnownTotal[key] = entry.knownTotal;
      if (entry.hasUnknownSources) {
        nutrientsUnknownKeys.push(key);
      }
      if (entry.isCompletelyUnknown) {
        nutrientsCompletelyUnknownKeys.push(key);
      }
    }

    const ts = nowIso();
    const event: FeedingEvent = {
      id: makeId('fe'),
      householdId: input.householdId,
      dogId: input.dogId,
      clientOperationId: clientOpId,
      fedAt: input.fedAt,
      items: input.items.map((i) => ({ ...i })),
      notes: input.notes.trim(),
      hadSafetyOverride: input.hadSafetyOverride,
      loggedByUserId: actorUserId,
      createdAt: ts,
      syncStatus: 'PENDING_UPLOAD',
    };

    const snapshot: FeedingSnapshot = {
      id: makeId('snap'),
      feedingEventId: event.id,
      householdId: input.householdId,
      dogId: input.dogId,
      dogProfileVersionId: latestVersion?.id ?? null,
      engineVersion: ELIGIBILITY_ENGINE_VERSION,
      totalGrams: nutritionSummary.totalGrams,
      eligibilityStatusAtFeeding: worstStatus,
      nutrientsKnownTotal,
      nutrientsUnknownKeys,
      nutrientsCompletelyUnknownKeys,
      functionalTagsPresent: nutritionSummary.functionalTags,
      frozenItems: input.items.map((i) => ({ ...i })),
      caToPRatio: nutritionSummary.caToPRatio,
      proteinGramsByGroup: provenance.proteinGramsByGroup,
      entityVersionRefs: {
        dogProfileVersionId: latestVersion?.id ?? null,
        recipeVersionIds: provenance.recipeVersionIds,
        compositionVersionIds: provenance.compositionVersionIds,
      },
      capturedAt: input.fedAt,
      syncStatus: 'PENDING_UPLOAD',
    };

    await this.db.transaction(
      'rw',
      [
        this.db.feedingEvents,
        this.db.feedingSnapshots,
        this.db.stockLots,
        this.db.stockReservations,
        this.db.stockTransactions,
        this.db.syncQueue,
      ],
      async () => {
        await this.db.feedingEvents.add(event);
        await this.db.feedingSnapshots.add(snapshot);
        // We place the meal record and its frozen nutrition receipt into the outbound tray right behind each other
        // so the receipt actually reaches the cloud before 90-day housekeeping can ever clean it locally.
        await this.enqueueSync('feeding_events', event.id, 'UPSERT', event, `fe:${clientOpId}`);
        await this.enqueueSync('feeding_snapshots', snapshot.id, 'UPSERT', snapshot, `fs:${clientOpId}`);

        // Apply one single idempotent deduction per stocked item inside the same transaction.
        for (let idx = 0; idx < input.items.length; idx += 1) {
          const item = input.items[idx];
          const targetLotId = item.stockLotId ?? (item.refKind === 'STOCK_LOT' ? item.refId : null);
          if (!targetLotId) {
            continue;
          }

          const txKey = `${clientOpId}:lot:${targetLotId}:${idx}`;
          const existingTx = await this.db.stockTransactions
            .where('idempotencyKey')
            .equals(txKey)
            .first();
          if (existingTx) {
            continue;
          }

          const lot = await this.db.stockLots.get(targetLotId);
          if (!lot) {
            continue;
          }

          const gramsPerPortion = lot.initialGrams / Math.max(1, lot.initialPortions);
          const nextRemainingGrams = Math.max(0, Math.round((lot.remainingGrams - item.grams) * 10) / 10);
          // For bulk bags we derive remaining portions from remaining weight so partial feeds never falsely show 0 portions (CQ-7).
          const nextRemainingPortions =
            nextRemainingGrams <= 0
              ? 0
              : Math.max(1, Math.round(nextRemainingGrams / Math.max(1, gramsPerPortion)));
          const portionsUsed = Math.max(0, lot.remainingPortions - nextRemainingPortions);

          await this.db.stockTransactions.add({
            id: makeId('stx'),
            householdId: input.householdId,
            stockLotId: lot.id,
            idempotencyKey: txKey,
            transactionType: 'FEEDING_DEDUCT',
            deltaGrams: -item.grams,
            deltaPortions: -portionsUsed,
            feedingEventId: event.id,
            createdByUserId: actorUserId,
            createdAt: ts,
            syncStatus: 'PENDING_UPLOAD',
          });

          await this.db.stockLots.update(lot.id, {
            remainingGrams: nextRemainingGrams,
            remainingPortions: nextRemainingPortions,
            version: lot.version + 1,
            updatedAt: ts,
            syncStatus: 'PENDING_UPLOAD',
          });

          // Automatically settle matching active reservation locks for this dog and stock lot as consumed,
          // prioritizing the exact planned meal when the owner picked a predefined portion from the active plan.
          let gramsToSettle = item.grams;
          const matchingLocks = await this.db.stockReservations
            .where('stockLotId')
            .equals(lot.id)
            .filter((r) => r.status === 'ACTIVE' && r.dogId === input.dogId)
            .toArray();
          matchingLocks.sort((a, b) => {
            if (input.plannedMealId) {
              const aExact = a.plannedMealId === input.plannedMealId ? 0 : 1;
              const bExact = b.plannedMealId === input.plannedMealId ? 0 : 1;
              if (aExact !== bExact) return aExact - bExact;
            }
            return a.createdAt.localeCompare(b.createdAt);
          });
          for (const lock of matchingLocks) {
            if (gramsToSettle <= 0) break;
            if (lock.reservedGrams <= gramsToSettle) {
              gramsToSettle -= lock.reservedGrams;
              await this.db.stockReservations.update(lock.id, {
                status: 'CONSUMED',
                syncStatus: 'PENDING_UPLOAD',
              });
            } else {
              await this.db.stockReservations.update(lock.id, {
                reservedGrams: Math.round((lock.reservedGrams - gramsToSettle) * 10) / 10,
                syncStatus: 'PENDING_UPLOAD',
              });
              gramsToSettle = 0;
            }
          }

          await this.enqueueSync(
            'stock_transactions',
            lot.id,
            'FEEDING_WITH_STOCK',
            {
              p_household_id: input.householdId,
              p_stock_lot_id: lot.id,
              p_idempotency_key: txKey,
              p_deduct_grams: item.grams,
              p_deduct_portions: portionsUsed,
              p_feeding_event_id: event.id,
              p_user_id: actorUserId,
            },
            txKey,
          );
        }
      },
    );

    return { event, snapshot, wasDuplicateReplay: false };
  }

  // ============================================================================
  // MEAL PLANS & SHOPPING LISTS
  // ============================================================================

  async generateAndSaveWeeklyPlan(
    actorUserId: string,
    dogId: string,
    startDate: string,
    days: number = 7,
  ): Promise<{
    plan: MealPlan;
    meals: PlannedMeal[];
    reservations: StockReservation[];
    stockShortfallGrams: number;
  }> {
    await this.requireLegalConsent(actorUserId);
    const dog = await this.db.dogs.get(dogId);
    if (!dog) {
      throw new Error('Pes nebyl nalezen.');
    }
    await this.requireHouseholdRole(dog.householdId, actorUserId, ['OWNER', 'ADMIN', 'MEMBER']);

    const [restrictions, recentSnapshots, ctx] = await Promise.all([
      this.db.dogRestrictions.where('dogId').equals(dogId).toArray(),
      this.db.feedingSnapshots.where('dogId').equals(dogId).toArray(),
      this.buildEligibilityContext(dog.householdId),
    ]);

    const targets = calculateDogNutritionalNeeds(dog, startDate);
    const planId = makeId('plan');
    let generated!: ReturnType<typeof generateWeeklyPlan>;
    const createdReservations: StockReservation[] = [];

    // Atomically read unreserved stock, solve ILP allocations, and write real-time reservation locks in one transaction.
    await this.db.transaction(
      'rw',
      [
        this.db.mealPlans,
        this.db.plannedMeals,
        this.db.stockLots,
        this.db.stockReservations,
        this.db.syncQueue,
      ],
      async () => {
        const [stockLots, activeReservations] = await Promise.all([
          this.db.stockLots.where('householdId').equals(dog.householdId).toArray(),
          this.db.stockReservations
            .where('householdId')
            .equals(dog.householdId)
            .filter((r) => r.status === 'ACTIVE')
            .toArray(),
        ]);

        const freshCtx = {
          ...ctx,
          stockLotsById: Object.fromEntries(stockLots.map((l) => [l.id, l])),
        };

        generated = generateWeeklyPlan({
          dog,
          targets,
          restrictions,
          stockLots,
          activeReservations,
          recentSnapshots,
          ctx: freshCtx,
          startDate,
          days,
          planId,
        });

        const ts = nowIso();
        const persistedPlan: MealPlan = {
          ...generated.plan,
          createdAt: ts,
          updatedAt: ts,
        };
        // We swap deterministic domain meal IDs for real UUIDs so PostgreSQL accepts planned_meals rows cleanly.
        const mealIdMap = new Map<string, string>();
        const persistedMeals: PlannedMeal[] = generated.meals.map((m) => {
          const uuid = makeId('pm');
          mealIdMap.set(m.id, uuid);
          return { ...m, id: uuid };
        });
        const remappedAllocations = generated.reservedAllocations.map((alloc) => ({
          ...alloc,
          plannedMealId: mealIdMap.get(alloc.plannedMealId) ?? alloc.plannedMealId,
        }));
        generated = {
          ...generated,
          plan: persistedPlan,
          meals: persistedMeals,
          reservedAllocations: remappedAllocations,
        };

        await this.db.mealPlans.add(persistedPlan);
        await this.db.plannedMeals.bulkAdd(persistedMeals);
        await this.enqueueSync('meal_plans', persistedPlan.id, 'UPSERT', persistedPlan);
        for (const mealRow of persistedMeals) {
          await this.enqueueSync('planned_meals', mealRow.id, 'UPSERT', mealRow);
        }

        // Persist atomic reservation locks enforcing sum(Allocation) <= AvailableStock for each lot.
        const lockExp = `${persistedPlan.endDate}T23:59:59Z`;
        const allocatedByLot = new Map<string, number>();

        for (let idx = 0; idx < generated.reservedAllocations.length; idx += 1) {
          const alloc = generated.reservedAllocations[idx];
          const lot = stockLots.find((l) => l.id === alloc.stockLotId);
          if (!lot) continue;

          const baseAvailable = computeAvailableStockGrams(lot, activeReservations);
          const alreadyAllocated = allocatedByLot.get(lot.id) ?? 0;
          const safeAlloc = Math.min(
            alloc.grams,
            Math.max(0, Math.round((baseAvailable - alreadyAllocated) * 10) / 10),
          );
          if (safeAlloc <= 0) continue;

          allocatedByLot.set(lot.id, alreadyAllocated + safeAlloc);
          const lockToken = `lock:${generated.plan.id}:${alloc.plannedMealId}:${lot.id}:${idx}`;
          const resRow: StockReservation = {
            id: makeId('sres'),
            householdId: dog.householdId,
            stockLotId: lot.id,
            mealPlanId: generated.plan.id,
            plannedMealId: alloc.plannedMealId,
            dogId: dog.id,
            reservedGrams: safeAlloc,
            status: 'ACTIVE',
            lockToken,
            createdAt: ts,
            expiresAt: lockExp,
            syncStatus: 'PENDING_UPLOAD',
          };
          createdReservations.push(resRow);
        }

        if (createdReservations.length > 0) {
          await this.db.stockReservations.bulkAdd(createdReservations);
          // We place each new reservation into the outbound sync tray so the cloud locks the same stock packs.
          for (const resRow of createdReservations) {
            await this.enqueueSync(
              'stock_reservations',
              resRow.id,
              'RESERVE_STOCK',
              resRow,
              resRow.lockToken,
            );
          }
        }
      },
    );

    return {
      plan: generated.plan,
      meals: generated.meals,
      reservations: createdReservations,
      stockShortfallGrams: generated.stockShortfallGrams,
    };
  }

  async optimizeExistingPlan(actorUserId: string, mealPlanId: string): Promise<PlannedMeal[]> {
    await this.requireLegalConsent(actorUserId);
    const plan = await this.db.mealPlans.get(mealPlanId);
    if (!plan) {
      throw new Error('Jídelníček nebyl nalezen.');
    }
    const dog = await this.db.dogs.get(plan.dogId);
    if (!dog) {
      throw new Error('Pes nebyl nalezen.');
    }
    await this.requireHouseholdRole(plan.householdId, actorUserId, ['OWNER', 'ADMIN', 'MEMBER']);

    const [restrictions, recentSnapshots, ctx] = await Promise.all([
      this.db.dogRestrictions.where('dogId').equals(dog.id).toArray(),
      this.db.feedingSnapshots.where('dogId').equals(dog.id).toArray(),
      this.buildEligibilityContext(plan.householdId),
    ]);

    const targets = calculateDogNutritionalNeeds(dog, plan.startDate);
    let optimized: PlannedMeal[] = [];

    // We atomically swap out old plan locks and rebuild replacements strictly from unreserved home stock.
    await this.db.transaction(
      'rw',
      [
        this.db.mealPlans,
        this.db.plannedMeals,
        this.db.stockLots,
        this.db.stockReservations,
        this.db.syncQueue,
      ],
      async () => {
        const [existingMeals, stockLots, allActiveReservations] = await Promise.all([
          this.db.plannedMeals.where('mealPlanId').equals(mealPlanId).toArray(),
          this.db.stockLots.where('householdId').equals(plan.householdId).toArray(),
          this.db.stockReservations
            .where('householdId')
            .equals(plan.householdId)
            .filter((r) => r.status === 'ACTIVE')
            .toArray(),
        ]);

        const ownActiveReservations = allActiveReservations.filter((r) => r.mealPlanId === plan.id);
        const otherActiveReservations = allActiveReservations.filter((r) => r.mealPlanId !== plan.id);
        const freshCtx = {
          ...ctx,
          stockLotsById: Object.fromEntries(stockLots.map((l) => [l.id, l])),
        };

        optimized = optimizeMealPlan(existingMeals, {
          dog,
          targets,
          restrictions,
          stockLots,
          activeReservations: otherActiveReservations,
          recentSnapshots,
          ctx: freshCtx,
          startDate: plan.startDate,
          days: Math.max(1, existingMeals.length),
          planId: plan.id,
        });

        for (const lock of ownActiveReservations) {
          await this.db.stockReservations.update(lock.id, {
            status: 'RELEASED',
            syncStatus: 'PENDING_UPLOAD',
          });
        }
        if (ownActiveReservations.length > 0) {
          await this.enqueueSync(
            'stock_reservations',
            plan.id,
            'RELEASE_PLAN_RESERVATIONS',
            { p_household_id: plan.householdId, p_meal_plan_id: plan.id },
          );
        }

        const ts = nowIso();
        const lockExp = `${plan.endDate}T23:59:59Z`;
        const allocatedByLot = new Map<string, number>();
        const newReservations: StockReservation[] = [];

        for (const meal of optimized) {
          for (let idx = 0; idx < meal.items.length; idx += 1) {
            const item = meal.items[idx];
            if (item.refKind !== 'STOCK_LOT' || item.grams <= 0) continue;
            const lot = stockLots.find((l) => l.id === item.refId);
            if (!lot) continue;

            const baseAvailable = computeAvailableStockGrams(lot, otherActiveReservations);
            const alreadyAllocated = allocatedByLot.get(lot.id) ?? 0;
            const safeAlloc = Math.min(
              item.grams,
              Math.max(0, Math.round((baseAvailable - alreadyAllocated) * 10) / 10),
            );
            if (safeAlloc <= 0) continue;

            allocatedByLot.set(lot.id, alreadyAllocated + safeAlloc);
            newReservations.push({
              id: makeId('sres'),
              householdId: plan.householdId,
              stockLotId: lot.id,
              mealPlanId: plan.id,
              plannedMealId: meal.id,
              dogId: dog.id,
              reservedGrams: safeAlloc,
              status: 'ACTIVE',
              lockToken: `lock:${plan.id}:${meal.id}:${lot.id}:opt:${idx}:${Date.now()}`,
              createdAt: ts,
              expiresAt: lockExp,
              syncStatus: 'PENDING_UPLOAD',
            });
          }
        }

        await this.db.plannedMeals.bulkPut(optimized);
        const updatedPlan: MealPlan = {
          ...plan,
          mode: 'OPTIMIZE',
          status: 'ACTIVE',
          reviewReason: null,
          version: plan.version + 1,
          updatedAt: ts,
          syncStatus: 'PENDING_UPLOAD',
        };
        await this.db.mealPlans.put(updatedPlan);
        // We send the updated plan and its meals before locking stock so cloud records never hit missing parents.
        await this.enqueueSync('meal_plans', plan.id, 'UPSERT', updatedPlan);
        for (const mealRow of optimized) {
          await this.enqueueSync('planned_meals', mealRow.id, 'UPSERT', mealRow);
        }

        if (newReservations.length > 0) {
          await this.db.stockReservations.bulkAdd(newReservations);
          for (const resRow of newReservations) {
            await this.enqueueSync(
              'stock_reservations',
              resRow.id,
              'RESERVE_STOCK',
              resRow,
              resRow.lockToken,
            );
          }
        }
      },
    );

    return optimized;
  }

  async addManualPlannedMeal(
    actorUserId: string,
    input: {
      householdId: string;
      dogId: string;
      mealPlanId?: string;
      plannedDate: string;
      mealSlot: number;
      refKind: PlannedMeal['items'][number]['refKind'];
      refId: string;
      label: string;
      grams: number;
    },
  ): Promise<{ plan: MealPlan; meal: PlannedMeal }> {
    await this.requireLegalConsent(actorUserId);
    await this.requireHouseholdRole(input.householdId, actorUserId, ['OWNER', 'ADMIN', 'MEMBER']);

    // We enforce strict stock-only meal planning even for manual entries so no unstocked catalog item enters a plan.
    if (input.refKind !== 'STOCK_LOT') {
      throw new Error('STOCK_ONLY_REQUIRED: Do jídelníčku lze přidat pouze dostupnou šarži ze skladu.');
    }

    const grams = Math.round(input.grams * 10) / 10;
    if (grams <= 0) {
      throw new Error('Množství musí být kladné.');
    }

    const [restrictions, ctx] = await Promise.all([
      this.db.dogRestrictions.where('dogId').equals(input.dogId).toArray(),
      this.buildEligibilityContext(input.householdId),
    ]);

    let plan!: MealPlan;
    let meal!: PlannedMeal;

    await this.db.transaction(
      'rw',
      [
        this.db.mealPlans,
        this.db.plannedMeals,
        this.db.stockLots,
        this.db.stockReservations,
        this.db.syncQueue,
      ],
      async () => {
        const lot = await this.db.stockLots.get(input.refId);
        if (!lot || lot.householdId !== input.householdId) {
          throw new Error('STOCK_ONLY_REQUIRED: Zvolená skladová šarže nebyla v domácnosti nalezena.');
        }
        if (lot.expiresAt.slice(0, 10) < input.plannedDate.slice(0, 10)) {
          throw new Error('STOCK_LOT_EXPIRED: Zvolená skladová šarže má expiraci před datem plánovaného krmení.');
        }

        const activeLocks = await this.db.stockReservations
          .where('stockLotId')
          .equals(lot.id)
          .filter((r) => r.status === 'ACTIVE')
          .toArray();
        const available = computeAvailableStockGrams(lot, activeLocks);
        if (grams > available + 1e-6) {
          throw new Error(
            `STOCK_RESERVATION_CONFLICT: Požadováno ${grams} g, ale k dispozici je pouze ${available} g bez rezervace.`,
          );
        }

        const freshCtx = {
          ...ctx,
          stockLotsById: { ...ctx.stockLotsById, [lot.id]: lot },
        };
        const verdict = checkEligibility('STOCK_LOT', lot.id, restrictions, freshCtx);

        const existingPlan = input.mealPlanId ? await this.db.mealPlans.get(input.mealPlanId) : undefined;
        const ts = nowIso();
        if (existingPlan) {
          plan = existingPlan;
        } else {
          plan = {
            id: makeId('plan'),
            householdId: input.householdId,
            dogId: input.dogId,
            title: `Ruční jídelníček (${input.plannedDate})`,
            startDate: input.plannedDate,
            endDate: input.plannedDate,
            mode: 'MANUAL',
            status: verdict.canAutoPlan ? 'ACTIVE' : 'NEEDS_REVIEW',
            reviewReason: verdict.canAutoPlan ? null : `Obsahuje položku: ${verdict.status}`,
            createdAt: ts,
            updatedAt: ts,
            version: 1,
            syncStatus: 'PENDING_UPLOAD',
          };
          await this.db.mealPlans.add(plan);
          await this.enqueueSync('meal_plans', plan.id, 'UPSERT', plan);
        }

        meal = {
          id: makeId('pm'),
          mealPlanId: plan.id,
          dogId: input.dogId,
          plannedDate: input.plannedDate,
          mealSlot: input.mealSlot,
          items: [
            {
              id: makeId('pmi'),
              refKind: 'STOCK_LOT',
              refId: lot.id,
              label: input.label || lot.label,
              grams,
              eligibilityAtPlanTime: verdict.status,
            },
          ],
          needsReview: !verdict.canAutoPlan,
          reviewReason: verdict.canAutoPlan ? null : `${input.label || lot.label}: ${verdict.status}`,
        };
        await this.db.plannedMeals.add(meal);
        await this.enqueueSync('planned_meals', meal.id, 'UPSERT', meal);

        const lockToken = `lock:${plan.id}:${meal.id}:${lot.id}:${Date.now()}`;
        const reservation: StockReservation = {
          id: makeId('sres'),
          householdId: input.householdId,
          stockLotId: lot.id,
          mealPlanId: plan.id,
          plannedMealId: meal.id,
          dogId: input.dogId,
          reservedGrams: grams,
          status: 'ACTIVE',
          lockToken,
          createdAt: ts,
          expiresAt: `${plan.endDate}T23:59:59Z`,
          syncStatus: 'PENDING_UPLOAD',
        };
        await this.db.stockReservations.add(reservation);
        await this.enqueueSync('stock_reservations', reservation.id, 'RESERVE_STOCK', reservation, lockToken);
      },
    );

    return { plan, meal };
  }

  // We delete every planned meal for one calendar day and atomically release only that day's ACTIVE stock locks.
  // Historical feeding snapshots and CONSUMED locks are never touched.
  async deletePlannedDay(
    actorUserId: string,
    mealPlanId: string,
    plannedDate: string,
  ): Promise<{ deletedMealIds: string[]; releasedReservationCount: number }> {
    await this.requireLegalConsent(actorUserId);
    const plan = await this.db.mealPlans.get(mealPlanId);
    if (!plan) {
      return { deletedMealIds: [], releasedReservationCount: 0 };
    }
    await this.requireHouseholdRole(plan.householdId, actorUserId, ['OWNER', 'ADMIN', 'MEMBER']);

    const targetDay = plannedDate.slice(0, 10);
    let deletedMealIds: string[] = [];
    let releasedReservationCount = 0;

    await this.db.transaction(
      'rw',
      [this.db.mealPlans, this.db.plannedMeals, this.db.stockReservations, this.db.syncQueue],
      async () => {
        const dayMeals = await this.db.plannedMeals
          .where('mealPlanId')
          .equals(mealPlanId)
          .filter((m) => m.plannedDate.slice(0, 10) === targetDay)
          .toArray();
        if (dayMeals.length === 0) {
          return;
        }

        deletedMealIds = dayMeals.map((m) => m.id);
        const mealIdSet = new Set(deletedMealIds);

        const activeDayLocks = await this.db.stockReservations
          .where('mealPlanId')
          .equals(mealPlanId)
          .filter(
            (r) =>
              r.status === 'ACTIVE' &&
              r.plannedMealId !== null &&
              mealIdSet.has(r.plannedMealId),
          )
          .toArray();

        const ts = nowIso();
        for (const lock of activeDayLocks) {
          const releasedLock: StockReservation = {
            ...lock,
            status: 'RELEASED',
            syncStatus: 'PENDING_UPLOAD',
          };
          await this.db.stockReservations.put(releasedLock);
          await this.enqueueSync(
            'stock_reservations',
            releasedLock.id,
            'UPSERT',
            releasedLock,
            `release-day:${releasedLock.id}:${ts}`,
          );
        }
        releasedReservationCount = activeDayLocks.length;

        await this.db.plannedMeals.bulkDelete(deletedMealIds);
        for (const mealId of deletedMealIds) {
          await this.enqueueSync('planned_meals', mealId, 'DELETE', { id: mealId });
        }

        const updatedPlan: MealPlan = {
          ...plan,
          version: plan.version + 1,
          updatedAt: ts,
          syncStatus: 'PENDING_UPLOAD',
        };
        await this.db.mealPlans.put(updatedPlan);
        await this.enqueueSync('meal_plans', updatedPlan.id, 'UPSERT', updatedPlan);
      },
    );

    return { deletedMealIds, releasedReservationCount };
  }

  // We delete an entire meal plan and its planned meals while atomically releasing every ACTIVE lock
  // and preserving all CONSUMED reservations and immutable feeding snapshots.
  async deleteMealPlan(
    actorUserId: string,
    mealPlanId: string,
  ): Promise<{ deletedMealCount: number; releasedReservationCount: number }> {
    await this.requireLegalConsent(actorUserId);
    const plan = await this.db.mealPlans.get(mealPlanId);
    if (!plan) {
      return { deletedMealCount: 0, releasedReservationCount: 0 };
    }
    await this.requireHouseholdRole(plan.householdId, actorUserId, ['OWNER', 'ADMIN', 'MEMBER']);

    let deletedMealCount = 0;
    let releasedReservationCount = 0;

    await this.db.transaction(
      'rw',
      [this.db.mealPlans, this.db.plannedMeals, this.db.stockReservations, this.db.syncQueue],
      async () => {
        const [meals, activeLocks] = await Promise.all([
          this.db.plannedMeals.where('mealPlanId').equals(mealPlanId).toArray(),
          this.db.stockReservations
            .where('mealPlanId')
            .equals(mealPlanId)
            .filter((r) => r.status === 'ACTIVE')
            .toArray(),
        ]);

        for (const lock of activeLocks) {
          await this.db.stockReservations.update(lock.id, {
            status: 'RELEASED',
            syncStatus: 'PENDING_UPLOAD',
          });
        }
        releasedReservationCount = activeLocks.length;

        if (activeLocks.length > 0) {
          await this.enqueueSync(
            'stock_reservations',
            mealPlanId,
            'RELEASE_PLAN_RESERVATIONS',
            { p_household_id: plan.householdId, p_meal_plan_id: mealPlanId },
          );
        }

        const mealIds = meals.map((m) => m.id);
        deletedMealCount = mealIds.length;
        if (mealIds.length > 0) {
          await this.db.plannedMeals.bulkDelete(mealIds);
          for (const mealId of mealIds) {
            await this.enqueueSync('planned_meals', mealId, 'DELETE', { id: mealId });
          }
        }

        await this.db.mealPlans.delete(mealPlanId);
        await this.enqueueSync('meal_plans', mealPlanId, 'DELETE', { id: mealPlanId });
      },
    );

    return { deletedMealCount, releasedReservationCount };
  }

  // We swap a planned meal line to another same-category eligible in-stock pack or adjust its grams,
  // atomically releasing the old lock and acquiring the new lock without ever oversubscribing household stock.
  async updatePlannedMealItem(
    actorUserId: string,
    input: {
      mealPlanId: string;
      plannedMealId: string;
      itemId: string;
      nextStockLotId: string;
      nextGrams: number;
    },
  ): Promise<{ meal: PlannedMeal; reservation: StockReservation }> {
    await this.requireLegalConsent(actorUserId);
    const plan = await this.db.mealPlans.get(input.mealPlanId);
    if (!plan) {
      throw new Error('Jídelníček nebyl nalezen.');
    }
    await this.requireHouseholdRole(plan.householdId, actorUserId, ['OWNER', 'ADMIN', 'MEMBER']);

    const nextGrams = Math.round(input.nextGrams * 10) / 10;
    if (!Number.isFinite(nextGrams) || nextGrams <= 0) {
      throw new Error('Množství musí být kladné.');
    }

    const dog = await this.db.dogs.get(plan.dogId);
    if (!dog) {
      throw new Error('Pes nebyl nalezen.');
    }

    const [restrictions, ctx] = await Promise.all([
      this.db.dogRestrictions.where('dogId').equals(dog.id).toArray(),
      this.buildEligibilityContext(plan.householdId),
    ]);

    let updatedMeal!: PlannedMeal;
    let newReservation!: StockReservation;

    await this.db.transaction(
      'rw',
      [
        this.db.mealPlans,
        this.db.plannedMeals,
        this.db.stockLots,
        this.db.stockReservations,
        this.db.syncQueue,
      ],
      async () => {
        const [meal, stockLots, activeReservations] = await Promise.all([
          this.db.plannedMeals.get(input.plannedMealId),
          this.db.stockLots.where('householdId').equals(plan.householdId).toArray(),
          this.db.stockReservations
            .where('householdId')
            .equals(plan.householdId)
            .filter((r) => r.status === 'ACTIVE')
            .toArray(),
        ]);

        if (!meal || meal.mealPlanId !== plan.id) {
          throw new Error('Plánované krmení nebylo nalezeno.');
        }
        const targetItem = meal.items.find((i) => i.id === input.itemId);
        if (!targetItem) {
          throw new Error('Položka v plánovaném krmení nebyla nalezena.');
        }

        const freshCtx = {
          ...ctx,
          stockLotsById: Object.fromEntries(stockLots.map((l) => [l.id, l])),
        };

        const candidates = getEligibleSwapCandidates({
          dog,
          restrictions,
          stockLots,
          activeReservations,
          ctx: freshCtx,
          mealPlanId: plan.id,
          plannedMealId: meal.id,
          plannedDate: meal.plannedDate,
          currentItem: targetItem,
        });

        const chosen = candidates.find((c) => c.lot.id === input.nextStockLotId);
        if (!chosen) {
          throw new Error(
            'SWAP_CANDIDATE_INVALID: Zvolená položka není ve stejné kategorii, je mimo sklad nebo porušuje omezení psa.',
          );
        }

        if (nextGrams > chosen.availableGrams + 1e-6) {
          throw new Error(
            `STOCK_RESERVATION_CONFLICT: Požadováno ${nextGrams} g, ale k dispozici je pouze ${chosen.availableGrams} g bez rezervace.`,
          );
        }

        const ts = nowIso();

        // Release only the edited item's own ACTIVE lock on its previous stock lot.
        if (targetItem.refKind === 'STOCK_LOT') {
          const ownLocks = activeReservations.filter(
            (r) =>
              r.mealPlanId === plan.id &&
              r.plannedMealId === meal.id &&
              r.stockLotId === targetItem.refId &&
              r.status === 'ACTIVE',
          );
          let remainingToRelease = targetItem.grams;
          for (const lock of ownLocks) {
            if (remainingToRelease <= 1e-6) {
              break;
            }
            if (lock.reservedGrams <= remainingToRelease + 1e-6) {
              remainingToRelease -= lock.reservedGrams;
              const releasedLock: StockReservation = {
                ...lock,
                status: 'RELEASED',
                syncStatus: 'PENDING_UPLOAD',
              };
              await this.db.stockReservations.put(releasedLock);
              await this.enqueueSync(
                'stock_reservations',
                releasedLock.id,
                'UPSERT',
                releasedLock,
                `swap-release:${releasedLock.id}:${ts}`,
              );
            } else {
              const reducedLock: StockReservation = {
                ...lock,
                reservedGrams: Math.round((lock.reservedGrams - remainingToRelease) * 10) / 10,
                syncStatus: 'PENDING_UPLOAD',
              };
              remainingToRelease = 0;
              await this.db.stockReservations.put(reducedLock);
              await this.enqueueSync(
                'stock_reservations',
                reducedLock.id,
                'UPSERT',
                reducedLock,
                `swap-reduce:${reducedLock.id}:${ts}`,
              );
            }
          }
        }

        // Acquire the new atomic reservation lock for the swapped pack and weight.
        const lockToken = `lock:${plan.id}:${meal.id}:${chosen.lot.id}:swap:${Date.now()}:${Math.random().toString(36).slice(2, 6)}`;
        newReservation = {
          id: makeId('sres'),
          householdId: plan.householdId,
          stockLotId: chosen.lot.id,
          mealPlanId: plan.id,
          plannedMealId: meal.id,
          dogId: dog.id,
          reservedGrams: nextGrams,
          status: 'ACTIVE',
          lockToken,
          createdAt: ts,
          expiresAt: `${plan.endDate}T23:59:59Z`,
          syncStatus: 'PENDING_UPLOAD',
        };
        await this.db.stockReservations.add(newReservation);

        updatedMeal = {
          ...meal,
          items: meal.items.map((item) =>
            item.id === targetItem.id
              ? {
                  ...item,
                  refKind: 'STOCK_LOT',
                  refId: chosen.lot.id,
                  label: chosen.lot.label,
                  grams: nextGrams,
                  eligibilityAtPlanTime: chosen.eligibilityStatus,
                }
              : item,
          ),
        };
        await this.db.plannedMeals.put(updatedMeal);

        const updatedPlan: MealPlan = {
          ...plan,
          version: plan.version + 1,
          updatedAt: ts,
          syncStatus: 'PENDING_UPLOAD',
        };
        await this.db.mealPlans.put(updatedPlan);

        await this.enqueueSync('meal_plans', updatedPlan.id, 'UPSERT', updatedPlan);
        await this.enqueueSync('planned_meals', updatedMeal.id, 'UPSERT', updatedMeal);
        await this.enqueueSync(
          'stock_reservations',
          newReservation.id,
          'RESERVE_STOCK',
          newReservation,
          lockToken,
        );
      },
    );

    return { meal: updatedMeal, reservation: newReservation };
  }

  async generateAndSaveShoppingList(
    actorUserId: string,
    mealPlanId: string,
  ): Promise<{ list: ShoppingList; items: ShoppingItem[] }> {
    await this.requireLegalConsent(actorUserId);
    const plan = await this.db.mealPlans.get(mealPlanId);
    if (!plan) {
      throw new Error('Jídelníček nebyl nalezen.');
    }
    await this.requireHouseholdRole(plan.householdId, actorUserId, ['OWNER', 'ADMIN', 'MEMBER']);

    const [meals, stockLots, activeReservations, restrictions, ctx] = await Promise.all([
      this.db.plannedMeals.where('mealPlanId').equals(mealPlanId).toArray(),
      this.db.stockLots.where('householdId').equals(plan.householdId).toArray(),
      this.db.stockReservations
        .where('householdId')
        .equals(plan.householdId)
        .filter((r) => r.status === 'ACTIVE')
        .toArray(),
      this.db.dogRestrictions.where('dogId').equals(plan.dogId).toArray(),
      this.buildEligibilityContext(plan.householdId),
    ]);

    const ts = nowIso();
    const list: ShoppingList = {
      id: makeId('shop'),
      householdId: plan.householdId,
      mealPlanId: plan.id,
      title: `Nákup pro ${plan.title}`,
      currency: 'CZK',
      createdAt: ts,
      updatedAt: ts,
      syncStatus: 'PENDING_UPLOAD',
    };

    const items = generateShoppingListFromPlan(
      meals,
      stockLots,
      restrictions,
      ctx,
      list.id,
      plan.householdId,
      activeReservations,
      ts,
    ).map((item) => ({ ...item, id: makeId('sitem') }));

    await this.db.transaction('rw', [this.db.shoppingLists, this.db.shoppingItems, this.db.syncQueue], async () => {
      await this.db.shoppingLists.add(list);
      await this.enqueueSync('shopping_lists', list.id, 'UPSERT', list);
      if (items.length > 0) {
        await this.db.shoppingItems.bulkAdd(items);
        for (const item of items) {
          await this.enqueueSync('shopping_items', item.id, 'UPSERT', item);
        }
      }
    });

    return { list, items };
  }

  // We audit 30-60 days of immutable snapshots and save a retail-pack-rounded corrective shopping list.
  async generateAndSaveRetrospectiveShoppingList(
    actorUserId: string,
    dogId: string,
    windowDays: 30 | 45 | 60 = 45,
  ): Promise<{ audit: RetrospectiveAuditReport; list: ShoppingList; items: ShoppingItem[] }> {
    await this.requireLegalConsent(actorUserId);
    const dog = await this.db.dogs.get(dogId);
    if (!dog) {
      throw new Error('Pes nebyl nalezen.');
    }
    await this.requireHouseholdRole(dog.householdId, actorUserId, ['OWNER', 'ADMIN', 'MEMBER']);

    const [snapshots, restrictions, stockLots, activeReservations, ctx] = await Promise.all([
      this.db.feedingSnapshots.where('dogId').equals(dogId).toArray(),
      this.db.dogRestrictions.where('dogId').equals(dogId).toArray(),
      this.db.stockLots.where('householdId').equals(dog.householdId).toArray(),
      this.db.stockReservations
        .where('householdId')
        .equals(dog.householdId)
        .filter((r) => r.status === 'ACTIVE')
        .toArray(),
      this.buildEligibilityContext(dog.householdId),
    ]);

    const ts = nowIso();
    const targets = calculateDogNutritionalNeeds(dog, ts.slice(0, 10));
    const audit = auditFeedingHistory({
      snapshots,
      targets,
      ctx,
      windowDays,
      referenceNowIso: ts,
    });

    const list: ShoppingList = {
      id: makeId('shop-retro'),
      householdId: dog.householdId,
      mealPlanId: null,
      title: `Korekční nákup (${dog.name}, ${audit.windowDays} dní)`,
      currency: 'CZK',
      createdAt: ts,
      updatedAt: ts,
      syncStatus: 'PENDING_UPLOAD',
    };

    const items = generateCorrectiveShoppingList({
      audit,
      dog,
      restrictions,
      stockLots,
      activeReservations,
      ctx,
      shoppingListId: list.id,
      householdId: dog.householdId,
      referenceDateIso: ts,
    }).map((item) => ({ ...item, id: makeId('sitem') }));

    await this.db.transaction('rw', [this.db.shoppingLists, this.db.shoppingItems, this.db.syncQueue], async () => {
      await this.db.shoppingLists.add(list);
      await this.enqueueSync('shopping_lists', list.id, 'UPSERT', list);
      if (items.length > 0) {
        await this.db.shoppingItems.bulkAdd(items);
        for (const item of items) {
          await this.enqueueSync('shopping_items', item.id, 'UPSERT', item);
        }
      }
    });

    return { audit, list, items };
  }

  async updateShoppingItem(
    itemId: string,
    patch: { manualPrice?: number | null; isPurchased?: boolean },
  ): Promise<void> {
    const existing = await this.db.shoppingItems.get(itemId);
    if (!existing) {
      return;
    }
    const updated: ShoppingItem = {
      ...existing,
      ...patch,
      syncStatus: 'PENDING_UPLOAD',
    };
    await this.db.transaction('rw', [this.db.shoppingItems, this.db.syncQueue], async () => {
      await this.db.shoppingItems.put(updated);
      await this.enqueueSync('shopping_items', updated.id, 'UPSERT', updated);
    });
  }

  // ============================================================================
  // HEALTH JOURNAL & WEIGHT RECORDS
  // ============================================================================

  async addWeightRecord(
    actorUserId: string,
    input: {
      householdId: string;
      dogId: string;
      recordedAt: string;
      weightKg: number;
      bcs: number;
      mcs: MuscleConditionScore;
      notes: string;
    },
  ): Promise<WeightRecord> {
    await this.requireLegalConsent(actorUserId);
    await this.requireHouseholdRole(input.householdId, actorUserId, ['OWNER', 'ADMIN', 'MEMBER']);

    const record: WeightRecord = {
      id: makeId('wt'),
      ...input,
      syncStatus: 'PENDING_UPLOAD',
    };
    await this.db.transaction('rw', [this.db.weightRecords, this.db.syncQueue], async () => {
      await this.db.weightRecords.add(record);
      await this.enqueueSync('weight_records', record.id, 'UPSERT', record);
    });
    await this.updateDog(actorUserId, input.dogId, {
      currentWeightKg: input.weightKg,
      bcs: input.bcs,
      mcs: input.mcs,
    });
    return record;
  }

  async addHealthEvent(
    actorUserId: string,
    input: {
      householdId: string;
      dogId: string;
      eventType: HealthEventType;
      occurredAt: string;
      title: string;
      stoolScore: number | null;
      severity: number | null;
      medicationDosage?: string | null;
      medicationFrequency?: string | null;
      vaccineBatch?: string | null;
      nextDueDate?: string | null;
      notes: string;
      attachmentDataUrl?: string | null;
      attachmentStoragePath?: string | null;
    },
  ): Promise<HealthEvent> {
    await this.requireLegalConsent(actorUserId);
    await this.requireHouseholdRole(input.householdId, actorUserId, ['OWNER', 'ADMIN', 'MEMBER']);

    const event: HealthEvent = {
      id: makeId('hlth'),
      householdId: input.householdId,
      dogId: input.dogId,
      eventType: input.eventType,
      occurredAt: input.occurredAt,
      title: input.title.trim(),
      stoolScore: input.stoolScore,
      severity: input.severity,
      medicationDosage: input.medicationDosage?.trim() || null,
      medicationFrequency: input.medicationFrequency?.trim() || null,
      vaccineBatch: input.vaccineBatch?.trim() || null,
      nextDueDate: input.nextDueDate?.trim() || null,
      notes: input.notes.trim(),
      attachmentDataUrl: input.attachmentDataUrl ?? null,
      attachmentStoragePath: input.attachmentStoragePath ?? null,
      syncStatus: 'PENDING_UPLOAD',
    };
    await this.db.healthEvents.add(event);
    await this.enqueueSync('health_events', event.id, 'UPSERT', event);
    return event;
  }

  // ============================================================================
  // COMMUNITY PRODUCT CATALOG & VERIFICATION WORKFLOW (DoD #6)
  // ============================================================================

  async submitCommunityProduct(
    authorUserId: string,
    input: SubmitCommunityProductInput,
  ): Promise<CatalogItem> {
    const ts = nowIso();
    const itemId = makeId('cat');
    const compId = makeId('comp');

    const comp: ProductCompositionVersion = {
      id: compId,
      catalogItemId: itemId,
      versionNumber: 1,
      isCompositionComplete: input.isCompositionComplete,
      lines: input.lines,
      nutrientsPer100g: createNutrientProfile(input.nutrientsPer100g),
      functionalTags: input.functionalTags,
      createdByUserId: authorUserId,
      createdAt: ts,
    };

    const item: CatalogItem = {
      id: itemId,
      brand: input.brand.trim(),
      nameCs: input.nameCs.trim(),
      nameEn: (input.nameEn || input.nameCs).trim(),
      itemType: input.itemType,
      verificationStatus: 'PENDING_REVIEW', // Immediately published as pending review
      activeCompositionVersionId: compId,
      labelPhotoDataUrl: input.labelPhotoDataUrl,
      labelPhotoStoragePath: input.labelPhotoStoragePath,
      createdByUserId: authorUserId,
      verifiedByAdminUserId: null,
      confirmationCount: 0,
      mergedIntoCatalogItemId: null,
      createdAt: ts,
      updatedAt: ts,
      syncStatus: 'PENDING_UPLOAD',
    };

    await this.db.transaction(
      'rw',
      [this.db.catalogItems, this.db.productCompositionVersions, this.db.syncQueue],
      async () => {
        await this.db.productCompositionVersions.add(comp);
        await this.db.catalogItems.add(item);
        // We send the parent product before its v1 composition so cloud links always resolve.
        await this.enqueueSync('catalog_items', item.id, 'UPSERT', item);
        await this.enqueueSync('product_composition_versions', comp.id, 'UPSERT', comp);
      },
    );

    return item;
  }

  // We publish a fresh composition edition (v+1) for an existing commercial product so older feeding logs remain linked to v1.
  async updateCommunityProductComposition(
    editorUserId: string,
    catalogItemId: string,
    input: {
      isCompositionComplete: boolean;
      lines: ProductCompositionLine[];
      nutrientsPer100g: Partial<NutrientProfilePer100g>;
      functionalTags: FunctionalTagKey[];
    },
  ): Promise<ProductCompositionVersion> {
    const item = await this.db.catalogItems.get(catalogItemId);
    if (!item) {
      throw new Error('Komunitní produkt nebyl nalezen.');
    }
    const existingVersions = await this.db.productCompositionVersions
      .where('catalogItemId')
      .equals(catalogItemId)
      .toArray();
    const maxVersion = existingVersions.reduce((m, v) => Math.max(m, v.versionNumber), 0);

    const ts = nowIso();
    const nextVersion: ProductCompositionVersion = {
      id: makeId('comp'),
      catalogItemId,
      versionNumber: maxVersion + 1,
      isCompositionComplete: input.isCompositionComplete,
      lines: input.lines.map((l) => ({ ...l })),
      nutrientsPer100g: createNutrientProfile(input.nutrientsPer100g),
      functionalTags: [...input.functionalTags],
      createdByUserId: editorUserId,
      createdAt: ts,
    };

    await this.db.transaction(
      'rw',
      [this.db.productCompositionVersions, this.db.catalogItems, this.db.syncQueue],
      async () => {
        await this.db.productCompositionVersions.add(nextVersion);
        await this.db.catalogItems.update(catalogItemId, {
          activeCompositionVersionId: nextVersion.id,
          verificationStatus: 'PENDING_REVIEW',
          confirmationCount: 0,
          updatedAt: ts,
          syncStatus: 'PENDING_UPLOAD',
        });
        await this.enqueueSync(
          'product_composition_versions',
          nextVersion.id,
          'UPSERT',
          nextVersion,
        );
      },
    );

    return nextVersion;
  }

  async confirmCommunityProduct(
    catalogItemId: string,
    verifierUserId: string,
    isAdminApproval: boolean = false,
  ): Promise<CatalogItem> {
    const item = await this.db.catalogItems.get(catalogItemId);
    if (!item) {
      throw new Error('Komunitní produkt nebyl nalezen.');
    }
    if (item.createdByUserId === verifierUserId && !isAdminApproval) {
      throw new Error('Autor nemůže potvrdit vlastní přidaný produkt.');
    }

    const existingVote = await this.db.communityVerifications
      .where('[catalogItemId+userId]')
      .equals([catalogItemId, verifierUserId])
      .first();

    let createdVote: CommunityVerification | null = null;
    if (!existingVote) {
      createdVote = {
        id: makeId('cver'),
        catalogItemId,
        userId: verifierUserId,
        isAdminApproval,
        confirmedAt: nowIso(),
        syncStatus: 'PENDING_UPLOAD',
      };
      await this.db.communityVerifications.add(createdVote);
    }

    const votes = await this.db.communityVerifications
      .where('catalogItemId')
      .equals(catalogItemId)
      .toArray();

    const independentCount = new Set(
      votes.filter((v) => v.userId !== item.createdByUserId).map((v) => v.userId),
    ).size;

    const shouldVerify = isAdminApproval || independentCount >= COMMUNITY_VERIFICATION_THRESHOLD;
    const updated: CatalogItem = {
      ...item,
      confirmationCount: independentCount,
      verificationStatus: shouldVerify ? 'VERIFIED' : item.verificationStatus,
      verifiedByAdminUserId: isAdminApproval ? verifierUserId : item.verifiedByAdminUserId,
      updatedAt: nowIso(),
      syncStatus: 'PENDING_UPLOAD',
    };

    await this.db.transaction('rw', [this.db.catalogItems, this.db.syncQueue], async () => {
      await this.db.catalogItems.put(updated);
      // We send the vote row to the cloud so the database trigger safely promotes the product without bypassing governance locks.
      if (createdVote) {
        await this.enqueueSync('community_verifications', createdVote.id, 'UPSERT', createdVote);
      }
    });
    return updated;
  }

  async reportCommunityProduct(
    catalogItemId: string,
    reportedByUserId: string,
    reason: string,
  ): Promise<CompositionReport> {
    const report: CompositionReport = {
      id: makeId('rep'),
      catalogItemId,
      reportedByUserId,
      reason: reason.trim(),
      status: 'OPEN',
      createdAt: nowIso(),
      syncStatus: 'PENDING_UPLOAD',
    };
    await this.db.transaction('rw', [this.db.compositionReports, this.db.catalogItems, this.db.syncQueue], async () => {
      await this.db.compositionReports.add(report);
      await this.db.catalogItems.update(catalogItemId, {
        verificationStatus: 'FLAGGED',
        updatedAt: nowIso(),
      });
      await this.enqueueSync('composition_reports', report.id, 'UPSERT', report);
    });
    return report;
  }

  async mergeDuplicateCommunityProduct(
    duplicateItemId: string,
    canonicalItemId: string,
  ): Promise<void> {
    if (duplicateItemId === canonicalItemId) {
      return;
    }
    const existing = await this.db.catalogItems.get(duplicateItemId);
    if (!existing) {
      return;
    }
    const updated: CatalogItem = {
      ...existing,
      mergedIntoCatalogItemId: canonicalItemId,
      updatedAt: nowIso(),
      syncStatus: 'PENDING_UPLOAD',
    };
    await this.db.transaction('rw', [this.db.catalogItems, this.db.syncQueue], async () => {
      await this.db.catalogItems.put(updated);
      await this.enqueueSync('catalog_items', updated.id, 'UPSERT', updated);
    });
  }
}

export const barfiqRepo = new BarfiqRepository(barfiqDb);
