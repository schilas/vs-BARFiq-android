// We verify offline-first Dexie persistence, mandatory legal consent, idempotent stock deductions,
// community verification thresholds, and the 90-day rolling local log retention window.
import { beforeEach, describe, expect, it } from 'vitest';
import { createBarfiqDatabase, type BarfiqDatabase } from '../../src/db/barfiqDb';
import { BarfiqRepository } from '../../src/db/repositories';
import {
  createSupabaseSyncTransport,
  flushSyncQueue,
  pruneHistoricalLocalCache,
  serializePayloadForPostgres,
} from '../../src/db/syncEngine';
import { LEGAL_CONSENT_VERSION } from '../../src/types/domain';

describe('Offline-first Dexie repository, idempotent queue, and 90-day sync policy', () => {
  let db: BarfiqDatabase;
  let repo: BarfiqRepository;

  beforeEach(async () => {
    db = createBarfiqDatabase(`barfiq-test-${Date.now()}-${Math.random()}`);
    repo = new BarfiqRepository(db);
    await repo.ensureReferenceDataSeeded();
  });

  it('blocks dog creation and feeding logs until mandatory legal consent is saved (DoD #1)', async () => {
    const user = await repo.registerLocalUser('jana@barfiq.cz', 'Jana Novakova');
    const hh = await repo.createHousehold(user, 'Domacnost Novakovych');

    await expect(
      repo.createDog(user.id, {
        householdId: hh.id,
        name: 'Argo',
        breedId: 'breed-border-collie',
        sex: 'MALE',
        birthDate: '2024-01-01',
        isNeutered: false,
        currentWeightKg: 19,
        targetWeightKg: 19,
        lifeStage: 'ADULT',
        activityLevel: 'NORMAL',
        bcs: 5,
        mcs: 'NORMAL',
        mealsPerDay: 2,
      }),
    ).rejects.toThrow(/CONSENT_REQUIRED/);

    const consent = await repo.acceptLegalConsent(user.id, 'cs');
    expect(consent.consentVersion).toBe(LEGAL_CONSENT_VERSION);
    expect(await repo.hasAcceptedCurrentConsent(user.id)).toBe(true);

    const dog = await repo.createDog(user.id, {
      householdId: hh.id,
      name: 'Argo',
      breedId: 'breed-border-collie',
      sex: 'MALE',
      birthDate: '2024-01-01',
      isNeutered: false,
      currentWeightKg: 19,
      targetWeightKg: 19,
      lifeStage: 'ADULT',
      activityLevel: 'NORMAL',
      bcs: 5,
      mcs: 'NORMAL',
      mealsPerDay: 2,
    });
    expect(dog.name).toBe('Argo');
  });

  it('enforces household roles, flags future plans on allergy edits, and prevents double stock deduction (DoD #4, #8)', async () => {
    const owner = await repo.registerLocalUser('owner@barfiq.cz', 'Majitel');
    const member = await repo.registerLocalUser('member@barfiq.cz', 'Clen');
    await repo.acceptLegalConsent(owner.id, 'cs');
    await repo.acceptLegalConsent(member.id, 'cs');

    const hh = await repo.createHousehold(owner, 'Smecka');
    const invite = await repo.createInvitation(hh.id, owner.id, 'member@barfiq.cz', 'MEMBER');
    await repo.acceptInvitation(invite.inviteCode, member);

    const members = await db.householdMembers.where('householdId').equals(hh.id).toArray();
    expect(members.map((m) => m.role).sort()).toEqual(['MEMBER', 'OWNER']);

    // Member cannot invite new admins.
    await expect(
      repo.createInvitation(hh.id, member.id, 'other@barfiq.cz', 'ADMIN'),
    ).rejects.toThrow(/FORBIDDEN_ROLE/);

    const dog = await repo.createDog(owner.id, {
      householdId: hh.id,
      name: 'Max',
      breedId: 'breed-labrador',
      sex: 'MALE',
      birthDate: '2023-05-01',
      isNeutered: false,
      currentWeightKg: 30,
      targetWeightKg: 30,
      lifeStage: 'ADULT',
      activityLevel: 'NORMAL',
      bcs: 5,
      mcs: 'NORMAL',
      mealsPerDay: 2,
    });

    // Updating weight creates a new profile version.
    await repo.updateDog(owner.id, dog.id, { currentWeightKg: 32, activityLevel: 'HIGH' });
    const versions = await db.dogProfileVersions.where('dogId').equals(dog.id).toArray();
    expect(versions.length).toBe(2);

    // Stock a chicken freezer lot and generate an active future plan before allergy exists.
    const locations = await db.storageLocations.where('householdId').equals(hh.id).toArray();
    const freezer = locations.find((l) => l.locationType === 'FREEZER')!;

    const lot = await repo.addStockLot(owner.id, {
      householdId: hh.id,
      storageLocationId: freezer.id,
      locationType: 'FREEZER',
      refKind: 'INGREDIENT',
      refId: 'ing-chicken-breast',
      label: 'Kureci prsa balicek',
      batchCode: 'K-01',
      initialGrams: 1000,
      initialPortions: 4,
      preparedAt: '2026-12-01T00:00:00Z',
      expiresAt: '2027-01-15T00:00:00Z',
    });

    const futureStartDate = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    const { plan } = await repo.generateAndSaveWeeklyPlan(owner.id, dog.id, futureStartDate, 7);
    expect(plan.status).toBe('ACTIVE');

    // Log offline feeding with fixed clientOperationId; replaying it twice MUST NOT double-deduct stock!
    const opKey = 'offline-feed-op-999';
    const first = await repo.logFeedingEvent(member.id, {
      householdId: hh.id,
      dogId: dog.id,
      clientOperationId: opKey,
      fedAt: '2026-12-02T08:00:00Z',
      items: [
        {
          refKind: 'STOCK_LOT',
          refId: lot.id,
          label: lot.label,
          grams: 250,
          stockLotId: lot.id,
        },
      ],
      notes: 'Ranni davka offline',
      hadSafetyOverride: false,
    });

    const replay = await repo.logFeedingEvent(member.id, {
      householdId: hh.id,
      dogId: dog.id,
      clientOperationId: opKey,
      fedAt: '2026-12-02T08:00:00Z',
      items: [
        {
          refKind: 'STOCK_LOT',
          refId: lot.id,
          label: lot.label,
          grams: 250,
          stockLotId: lot.id,
        },
      ],
      notes: 'Ranni davka offline',
      hadSafetyOverride: false,
    });

    expect(replay.event.id).toBe(first.event.id);
    const lotAfter = await db.stockLots.get(lot.id);
    expect(lotAfter!.remainingGrams).toBe(750);
    expect(lotAfter!.remainingPortions).toBe(3);

    // Flush offline queue via mock transport and verify zero duplicate executions.
    let pushedCount = 0;
    const syncResult = await flushSyncQueue(db, async () => {
      pushedCount += 1;
    });
    expect(syncResult.syncedCount).toBeGreaterThan(0);
    expect(pushedCount).toBe(syncResult.syncedCount);

    // Adding POULTRY allergy flags future plan as NEEDS_REVIEW while preserving historical snapshot!
    await repo.addDogRestriction(owner.id, {
      dogId: dog.id,
      householdId: hh.id,
      restrictionType: 'CONFIRMED_ALLERGY',
      targetKind: 'ALLERGEN_GROUP',
      ingredientId: null,
      allergenGroup: 'POULTRY',
      notes: 'Novy nalez',
    });

    const updatedPlan = await db.mealPlans.get(plan.id);
    expect(updatedPlan!.status).toBe('NEEDS_REVIEW');

    const snapshot = await db.feedingSnapshots.where('feedingEventId').equals(first.event.id).first();
    expect(snapshot!.totalGrams).toBe(250);
    expect(snapshot!.eligibilityStatusAtFeeding).toBe('SUITABLE');
  });

  it('publishes community products as PENDING_REVIEW and promotes to VERIFIED at 3 independent votes (DoD #6)', async () => {
    const author = await repo.registerLocalUser('a@barfiq.cz', 'Autor');
    const v1 = await repo.registerLocalUser('v1@barfiq.cz', 'Overovatel 1');
    const v2 = await repo.registerLocalUser('v2@barfiq.cz', 'Overovatel 2');
    const v3 = await repo.registerLocalUser('v3@barfiq.cz', 'Overovatel 3');

    const item = await repo.submitCommunityProduct(author.id, {
      brand: 'CeskyBarf',
      nameCs: 'Jehneci komplet',
      nameEn: 'Lamb Complete',
      itemType: 'BARF_MIX',
      isCompositionComplete: true,
      lines: [
        {
          id: 'l-1',
          ingredientId: 'ing-lamb-shoulder',
          rawLabelText: 'Jehneci plec 80%',
          percentage: 80,
          hasGenericDeclaration: false,
        },
        {
          id: 'l-2',
          ingredientId: 'ing-lamb-ribs',
          rawLabelText: 'Jehneci zebra 20%',
          percentage: 20,
          hasGenericDeclaration: false,
        },
      ],
      nutrientsPer100g: {
        energy_kcal: 200,
        protein_g: 17,
        fat_g: 14,
        ca_g: 0.45,
        p_g: 0.35,
      },
      functionalTags: ['JOINT_COLLAGEN'],
      labelPhotoDataUrl: null,
      labelPhotoStoragePath: null,
    });

    expect(item.verificationStatus).toBe('PENDING_REVIEW');
    await expect(repo.confirmCommunityProduct(item.id, author.id, false)).rejects.toThrow();

    await repo.confirmCommunityProduct(item.id, v1.id, false);
    await repo.confirmCommunityProduct(item.id, v2.id, false);
    expect((await db.catalogItems.get(item.id))!.verificationStatus).toBe('PENDING_REVIEW');

    await repo.confirmCommunityProduct(item.id, v3.id, false);
    const verified = await db.catalogItems.get(item.id);
    expect(verified!.verificationStatus).toBe('VERIFIED');
    expect(verified!.confirmationCount).toBe(3);
  });

  it('prunes SYNCED logs older than 90 days while keeping PENDING_UPLOAD unsynced logs intact', async () => {
    const user = await repo.registerLocalUser('sync@barfiq.cz', 'Sync');
    await repo.acceptLegalConsent(user.id, 'cs');
    const hh = await repo.createHousehold(user, 'Domov');
    const dog = await repo.createDog(user.id, {
      householdId: hh.id,
      name: 'Bela',
      breedId: 'breed-mix-medium',
      sex: 'FEMALE',
      birthDate: '2022-01-01',
      isNeutered: true,
      currentWeightKg: 15,
      targetWeightKg: 15,
      lifeStage: 'ADULT',
      activityLevel: 'NORMAL',
      bcs: 5,
      mcs: 'NORMAL',
      mealsPerDay: 2,
    });

    await db.feedingEvents.bulkAdd([
      {
        id: 'fe-old-synced',
        householdId: hh.id,
        dogId: dog.id,
        clientOperationId: 'op-old-synced',
        fedAt: '2026-07-01T08:00:00Z', // > 90 days old
        items: [],
        notes: '',
        hadSafetyOverride: false,
        loggedByUserId: user.id,
        createdAt: '2026-07-01T08:00:00Z',
        syncStatus: 'SYNCED',
      },
      {
        id: 'fe-old-pending',
        householdId: hh.id,
        dogId: dog.id,
        clientOperationId: 'op-old-pending',
        fedAt: '2026-07-01T08:00:00Z', // > 90 days old BUT unsynced!
        items: [],
        notes: '',
        hadSafetyOverride: false,
        loggedByUserId: user.id,
        createdAt: '2026-07-01T08:00:00Z',
        syncStatus: 'PENDING_UPLOAD',
      },
      {
        id: 'fe-recent-synced',
        householdId: hh.id,
        dogId: dog.id,
        clientOperationId: 'op-recent',
        fedAt: '2026-11-20T08:00:00Z', // within 90 days
        items: [],
        notes: '',
        hadSafetyOverride: false,
        loggedByUserId: user.id,
        createdAt: '2026-11-20T08:00:00Z',
        syncStatus: 'SYNCED',
      },
    ]);

    const pruned = await pruneHistoricalLocalCache(db, '2026-12-02T12:00:00Z');
    expect(pruned.prunedFeedingEvents).toBe(1);
    expect(await db.feedingEvents.get('fe-old-synced')).toBeUndefined();
    expect(await db.feedingEvents.get('fe-old-pending')).toBeDefined();
    expect(await db.feedingEvents.get('fe-recent-synced')).toBeDefined();
  });

  it('enforces strict entity versioning for profiles, recipes, and products and rejects mutations on immutable feeding snapshots', async () => {
    const user = await repo.registerLocalUser('immut@barfiq.cz', 'Eva');
    await repo.acceptLegalConsent(user.id, 'cs');
    const hh = await repo.createHousehold(user, 'Domov');
    const dog = await repo.createDog(user.id, {
      householdId: hh.id,
      name: 'Nero',
      breedId: 'breed-border-collie',
      sex: 'MALE',
      birthDate: '2023-01-01',
      isNeutered: false,
      currentWeightKg: 20,
      targetWeightKg: 20,
      lifeStage: 'ADULT',
      activityLevel: 'NORMAL',
      bcs: 5,
      mcs: 'NORMAL',
      mealsPerDay: 2,
    });

    // 1. Product composition versioning: v1 stays preserved when v2 is published.
    const product = await repo.submitCommunityProduct(user.id, {
      brand: 'BarfTest',
      nameCs: 'Hovezi smes',
      nameEn: 'Beef mix',
      itemType: 'BARF_MIX',
      isCompositionComplete: true,
      lines: [
        {
          id: 'pl-1',
          ingredientId: 'ing-beef-chuck',
          rawLabelText: 'Hovezi 100%',
          percentage: 100,
          hasGenericDeclaration: false,
        },
      ],
      nutrientsPer100g: { energy_kcal: 200, protein_g: 18, ca_g: 0.5, p_g: 0.4 },
      functionalTags: [],
      labelPhotoDataUrl: null,
      labelPhotoStoragePath: null,
    });
    const v1CompId = product.activeCompositionVersionId;

    // Log a feeding using v1 product BEFORE v2 is created.
    const logged = await repo.logFeedingEvent(user.id, {
      householdId: hh.id,
      dogId: dog.id,
      fedAt: '2026-12-06T08:00:00Z',
      items: [
        {
          refKind: 'CATALOG_ITEM',
          refId: product.id,
          label: 'BarfTest Hovezi smes',
          grams: 200,
          stockLotId: null,
        },
      ],
      notes: 'v1 meal',
      hadSafetyOverride: false,
    });

    expect(logged.snapshot.entityVersionRefs?.compositionVersionIds).toContain(v1CompId);
    expect(logged.snapshot.proteinGramsByGroup?.BEEF).toBeGreaterThan(0);
    expect(logged.snapshot.nutrientsKnownTotal.protein_g).toBeCloseTo(36, 1);

    // Publish v2 product composition with completely different nutrients -> v1 & snapshot MUST remain untouched.
    const v2Comp = await repo.updateCommunityProductComposition(user.id, product.id, {
      isCompositionComplete: true,
      lines: [
        {
          id: 'pl-2',
          ingredientId: 'ing-lamb-shoulder',
          rawLabelText: 'Jehneci 100%',
          percentage: 100,
          hasGenericDeclaration: false,
        },
      ],
      nutrientsPer100g: { energy_kcal: 350, protein_g: 25, ca_g: 0.1, p_g: 0.2 },
      functionalTags: [],
    });
    expect(v2Comp.versionNumber).toBe(2);
    const allCompVersions = await db.productCompositionVersions
      .where('catalogItemId')
      .equals(product.id)
      .toArray();
    expect(allCompVersions).toHaveLength(2);

    // 2. Runtime immutability guard: attempting to mutate historical snapshot or version rows MUST throw IMMUTABLE_ENTITY!
    await expect(
      db.feedingSnapshots.update(logged.snapshot.id, { totalGrams: 999 }),
    ).rejects.toThrow(/IMMUTABLE_ENTITY/);

    await expect(
      db.productCompositionVersions.update(v1CompId, { isCompositionComplete: false }),
    ).rejects.toThrow(/IMMUTABLE_ENTITY/);

    const profileV1 = (await db.dogProfileVersions.where('dogId').equals(dog.id).toArray())[0];
    await expect(
      db.dogProfileVersions.update(profileV1.id, { weightKg: 99 }),
    ).rejects.toThrow(/IMMUTABLE_ENTITY/);

    // Updating syncStatus alone during cloud sync remains permitted.
    await expect(
      db.feedingSnapshots.update(logged.snapshot.id, { syncStatus: 'SYNCED' }),
    ).resolves.toBe(1);
  });

  it('prevents double-booking freezer stock across two dogs using real-time reservation locks and releases locks cleanly', async () => {
    const owner = await repo.registerLocalUser('locks@barfiq.cz', 'Petr');
    await repo.acceptLegalConsent(owner.id, 'cs');
    const hh = await repo.createHousehold(owner, 'DvaPsi');

    const dogA = await repo.createDog(owner.id, {
      householdId: hh.id,
      name: 'Rex',
      breedId: 'breed-border-collie',
      sex: 'MALE',
      birthDate: '2023-01-01',
      isNeutered: false,
      currentWeightKg: 20,
      targetWeightKg: 20,
      lifeStage: 'ADULT',
      activityLevel: 'NORMAL',
      bcs: 5,
      mcs: 'NORMAL',
      mealsPerDay: 2,
    });
    const dogB = await repo.createDog(owner.id, {
      householdId: hh.id,
      name: 'Mia',
      breedId: 'breed-border-collie',
      sex: 'FEMALE',
      birthDate: '2023-01-01',
      isNeutered: true,
      currentWeightKg: 18,
      targetWeightKg: 18,
      lifeStage: 'ADULT',
      activityLevel: 'NORMAL',
      bcs: 5,
      mcs: 'NORMAL',
      mealsPerDay: 2,
    });

    const freezer = (await db.storageLocations.where('householdId').equals(hh.id).toArray()).find(
      (l) => l.locationType === 'FREEZER',
    )!;
    const beefLot = await repo.addStockLot(owner.id, {
      householdId: hh.id,
      storageLocationId: freezer.id,
      locationType: 'FREEZER',
      refKind: 'INGREDIENT',
      refId: 'ing-beef-chuck',
      label: 'Hovezi balicek',
      batchCode: 'LOCK-1',
      initialGrams: 500,
      initialPortions: 2,
      preparedAt: '2026-12-01T00:00:00Z',
      expiresAt: '2027-01-20T00:00:00Z',
    });

    // Plan for Dog A locks up to 500g from beefLot.
    const planA = await repo.generateAndSaveWeeklyPlan(owner.id, dogA.id, '2026-12-08', 3);
    const planB = await repo.generateAndSaveWeeklyPlan(owner.id, dogB.id, '2026-12-08', 3);

    const activeReservations = await db.stockReservations
      .where('stockLotId')
      .equals(beefLot.id)
      .filter((r) => r.status === 'ACTIVE')
      .toArray();

    const totalReservedForLot = activeReservations.reduce((sum, r) => sum + r.reservedGrams, 0);
    // Strict invariant: combined active reservations across BOTH dogs NEVER exceed 500g remaining stock!
    expect(totalReservedForLot).toBeGreaterThan(0);
    expect(totalReservedForLot).toBeLessThanOrEqual(500);

    // Direct double-booking attempt beyond remaining unreserved stock MUST throw STOCK_RESERVATION_CONFLICT.
    await expect(
      repo.reserveStockLotManually(owner.id, {
        householdId: hh.id,
        stockLotId: beefLot.id,
        mealPlanId: planB.plan.id,
        dogId: dogB.id,
        grams: 500 - totalReservedForLot + 50,
      }),
    ).rejects.toThrow(/STOCK_RESERVATION_CONFLICT/);

    // Releasing Dog A's plan frees its reserved grams immediately.
    await repo.releasePlanReservations(owner.id, planA.plan.id);
    const unreservedAfterRelease = await repo.getUnreservedStockLots(hh.id);
    const beefAvailability = unreservedAfterRelease.find((row) => row.lot.id === beefLot.id)!;
    const planBReserved = activeReservations
      .filter((r) => r.mealPlanId === planB.plan.id)
      .reduce((s, r) => s + r.reservedGrams, 0);
    expect(beefAvailability.availableGrams).toBeCloseTo(500 - planBReserved, 1);

    // Optimizing Dog B's plan must respect stock-only rules and keep reservations within 500g.
    const optimizedB = await repo.optimizeExistingPlan(owner.id, planB.plan.id);
    for (const item of optimizedB.flatMap((m) => m.items)) {
      expect(item.refKind).toBe('STOCK_LOT');
      expect(item.refId).toBe(beefLot.id);
    }
    const postOptLocks = await db.stockReservations
      .where('stockLotId')
      .equals(beefLot.id)
      .filter((r) => r.status === 'ACTIVE')
      .toArray();
    const postOptTotal = postOptLocks.reduce((sum, r) => sum + r.reservedGrams, 0);
    expect(postOptTotal).toBeLessThanOrEqual(500);
  });

  it('generates zero fabricated meal items and zero reservations when household stock is empty', async () => {
    const owner = await repo.registerLocalUser('empty-stock@barfiq.cz', 'Karel');
    await repo.acceptLegalConsent(owner.id, 'cs');
    const hh = await repo.createHousehold(owner, 'PrazdnySklad');
    const dog = await repo.createDog(owner.id, {
      householdId: hh.id,
      name: 'Ben',
      breedId: 'breed-border-collie',
      sex: 'MALE',
      birthDate: '2023-01-01',
      isNeutered: false,
      currentWeightKg: 20,
      targetWeightKg: 20,
      lifeStage: 'ADULT',
      activityLevel: 'NORMAL',
      bcs: 5,
      mcs: 'NORMAL',
      mealsPerDay: 2,
    });

    const result = await repo.generateAndSaveWeeklyPlan(owner.id, dog.id, '2026-12-08', 7);
    expect(result.meals.flatMap((m) => m.items)).toHaveLength(0);
    expect(result.reservations).toHaveLength(0);
    expect(result.stockShortfallGrams).toBeGreaterThan(0);
  });

  it('serializes camelCase sync payloads to snake_case, dispatches reservation RPCs, and marks local records SYNCED for 90-day pruning (P0.1)', async () => {
    // 1. Deterministic camelCase -> snake_case serialization and local-only field stripping.
    const serializedDog = serializePayloadForPostgres(
      {
        id: 'dog-1',
        householdId: 'hh-1',
        currentWeightKg: 21.5,
        mealSlotRoutines: [{ slotNumber: 1, name: 'Rano', allowedCategories: ['MUSCLE_MEAT'] }],
        photoDataUrl: 'data:image/webp;base64,AAA',
        photoStoragePath: 'hh-1/dog-1.webp',
        syncStatus: 'PENDING_UPLOAD',
      },
      'dogs',
    );
    expect(serializedDog).toEqual({
      id: 'dog-1',
      household_id: 'hh-1',
      current_weight_kg: 21.5,
      meal_slot_routines_json: [{ slotNumber: 1, name: 'Rano', allowedCategories: ['MUSCLE_MEAT'] }],
      photo_storage_path: 'hh-1/dog-1.webp',
    });

    // 2. Plan generation & optimization enqueue reservation RPCs into syncQueue.
    const owner = await repo.registerLocalUser('sync-p01@barfiq.cz', 'SyncOwner');
    await repo.acceptLegalConsent(owner.id, 'cs');
    const hh = await repo.createHousehold(owner, 'SyncDomov');
    const dog = await repo.createDog(owner.id, {
      householdId: hh.id,
      name: 'Baryk',
      breedId: 'breed-border-collie',
      sex: 'MALE',
      birthDate: '2023-01-01',
      isNeutered: false,
      currentWeightKg: 20,
      targetWeightKg: 20,
      lifeStage: 'ADULT',
      activityLevel: 'NORMAL',
      bcs: 5,
      mcs: 'NORMAL',
      mealsPerDay: 2,
    });
    const freezer = (await db.storageLocations.where('householdId').equals(hh.id).toArray()).find(
      (l) => l.locationType === 'FREEZER',
    )!;
    const lot = await repo.addStockLot(owner.id, {
      householdId: hh.id,
      storageLocationId: freezer.id,
      locationType: 'FREEZER',
      refKind: 'INGREDIENT',
      refId: 'ing-beef-chuck',
      label: 'Hovezi',
      batchCode: 'SYNC-1',
      initialGrams: 1000,
      initialPortions: 4,
      preparedAt: '2026-06-01T00:00:00Z',
      expiresAt: '2027-01-20T00:00:00Z',
    });

    const generated = await repo.generateAndSaveWeeklyPlan(owner.id, dog.id, '2026-12-08', 2);
    expect(generated.reservations.length).toBeGreaterThan(0);

    const queueAfterGen = await db.syncQueue.toArray();
    expect(queueAfterGen.some((q) => q.operation === 'RESERVE_STOCK')).toBe(true);

    await repo.optimizeExistingPlan(owner.id, generated.plan.id);
    const queueAfterOpt = await db.syncQueue.toArray();
    expect(queueAfterOpt.some((q) => q.operation === 'RELEASE_PLAN_RESERVATIONS')).toBe(true);

    // Log an old (>90d) feeding event so we can prove flushSyncQueue marks it SYNCED and pruneHistoricalLocalCache prunes it.
    const oldFeed = await repo.logFeedingEvent(owner.id, {
      householdId: hh.id,
      dogId: dog.id,
      fedAt: '2026-07-01T08:00:00Z',
      items: [
        {
          refKind: 'STOCK_LOT',
          refId: lot.id,
          label: lot.label,
          grams: 200,
          stockLotId: lot.id,
        },
      ],
      notes: 'Stare krmeni',
      hadSafetyOverride: false,
    });
    expect((await db.feedingEvents.get(oldFeed.event.id))!.syncStatus).toBe('PENDING_UPLOAD');

    // 3. Verify createSupabaseSyncTransport dispatches snake_case upserts and reservation RPCs.
    const rpcCalls: Array<{ fn: string; args: Record<string, unknown> }> = [];
    const upsertCalls: Array<{ table: string; payload: Record<string, unknown> }> = [];
    const fakeSupabase = {
      rpc: async (fn: string, args: Record<string, unknown>) => {
        rpcCalls.push({ fn, args });
        return { error: null };
      },
      from: (table: string) => ({
        upsert: async (payload: Record<string, unknown>) => {
          upsertCalls.push({ table, payload });
          return { error: null };
        },
        delete: () => ({
          eq: async () => ({ error: null }),
        }),
      }),
    };

    const transport = createSupabaseSyncTransport(fakeSupabase as never);
    const flushRes = await flushSyncQueue(db, transport);
    expect(flushRes.failedCount).toBe(0);
    expect(flushRes.remainingQueueCount).toBe(0);

    expect(rpcCalls.some((c) => c.fn === 'reserve_stock_for_plan' && 'p_lock_token' in c.args)).toBe(true);
    expect(rpcCalls.some((c) => c.fn === 'release_plan_reservations' && 'p_meal_plan_id' in c.args)).toBe(true);
    expect(rpcCalls.some((c) => c.fn === 'apply_feeding_with_stock_deduction')).toBe(true);

    // Every upsert payload must use snake_case keys and omit local-only syncStatus.
    expect(upsertCalls.length).toBeGreaterThan(0);
    for (const call of upsertCalls) {
      expect('syncStatus' in call.payload).toBe(false);
      expect('sync_status' in call.payload).toBe(false);
      for (const key of Object.keys(call.payload)) {
        expect(key).toBe(key.toLowerCase());
      }
    }

    // 4. Local Dexie records must now be marked SYNCED so >90d pruning removes the old feeding event.
    expect((await db.feedingEvents.get(oldFeed.event.id))!.syncStatus).toBe('SYNCED');
    expect((await db.feedingSnapshots.get(oldFeed.snapshot.id))!.syncStatus).toBe('SYNCED');
    expect((await db.dogs.get(dog.id))!.syncStatus).toBe('SYNCED');

    const pruned = await pruneHistoricalLocalCache(db, '2026-12-22T12:00:00Z');
    expect(pruned.prunedFeedingEvents).toBe(1);
    expect(await db.feedingEvents.get(oldFeed.event.id)).toBeUndefined();
  });

  it('deletes a single planned day and releases only that day ACTIVE reservations while preserving other days', async () => {
    const owner = await repo.registerLocalUser('delday@barfiq.cz', 'Petr');
    await repo.acceptLegalConsent(owner.id, 'cs');
    const hh = await repo.createHousehold(owner, 'Domov');
    const dog = await repo.createDog(owner.id, {
      householdId: hh.id,
      name: 'Rex',
      breedId: 'breed-border-collie',
      sex: 'MALE',
      birthDate: '2023-01-01',
      isNeutered: false,
      currentWeightKg: 20,
      targetWeightKg: 20,
      lifeStage: 'ADULT',
      activityLevel: 'NORMAL',
      bcs: 5,
      mcs: 'NORMAL',
      mealsPerDay: 2,
    });
    const freezer = (await db.storageLocations.where('householdId').equals(hh.id).toArray()).find(
      (l) => l.locationType === 'FREEZER',
    )!;
    const beefLot = await repo.addStockLot(owner.id, {
      householdId: hh.id,
      storageLocationId: freezer.id,
      locationType: 'FREEZER',
      refKind: 'INGREDIENT',
      refId: 'ing-beef-chuck',
      label: 'Hovezi svalovina',
      batchCode: 'DD-1',
      initialGrams: 3000,
      initialPortions: 10,
      preparedAt: '2026-12-01T00:00:00Z',
      expiresAt: '2027-01-20T00:00:00Z',
    });

    const generated = await repo.generateAndSaveWeeklyPlan(owner.id, dog.id, '2026-12-10', 3);
    const day1Meals = generated.meals.filter((m) => m.plannedDate === '2026-12-10');
    const day1MealIds = new Set(day1Meals.map((m) => m.id));
    const day1ReservedGrams = generated.reservations
      .filter((r) => r.plannedMealId && day1MealIds.has(r.plannedMealId))
      .reduce((s, r) => s + r.reservedGrams, 0);
    const totalBefore = generated.reservations.reduce((s, r) => s + r.reservedGrams, 0);
    expect(day1ReservedGrams).toBeGreaterThan(0);

    const res = await repo.deletePlannedDay(owner.id, generated.plan.id, '2026-12-10');
    expect(res.deletedMealIds.sort()).toEqual(Array.from(day1MealIds).sort());
    expect(res.releasedReservationCount).toBeGreaterThan(0);

    const remainingMeals = await db.plannedMeals.where('mealPlanId').equals(generated.plan.id).toArray();
    expect(remainingMeals.some((m) => m.plannedDate === '2026-12-10')).toBe(false);
    expect(remainingMeals.some((m) => m.plannedDate === '2026-12-11')).toBe(true);
    expect(remainingMeals.some((m) => m.plannedDate === '2026-12-12')).toBe(true);

    const activeLocks = await db.stockReservations
      .where('mealPlanId')
      .equals(generated.plan.id)
      .filter((r) => r.status === 'ACTIVE')
      .toArray();
    const totalAfter = activeLocks.reduce((s, r) => s + r.reservedGrams, 0);
    expect(totalAfter).toBeCloseTo(totalBefore - day1ReservedGrams, 1);

    const unreserved = await repo.getUnreservedStockLots(hh.id);
    const beefAvail = unreserved.find((r) => r.lot.id === beefLot.id)!;
    expect(beefAvail.availableGrams).toBeCloseTo(3000 - totalAfter, 1);
  });

  it('deletes a whole meal plan, releases ACTIVE reservations, and preserves CONSUMED records and feedingSnapshots', async () => {
    const owner = await repo.registerLocalUser('delplan@barfiq.cz', 'Jana');
    await repo.acceptLegalConsent(owner.id, 'cs');
    const hh = await repo.createHousehold(owner, 'Domov');
    const dog = await repo.createDog(owner.id, {
      householdId: hh.id,
      name: 'Mia',
      breedId: 'breed-border-collie',
      sex: 'FEMALE',
      birthDate: '2023-01-01',
      isNeutered: true,
      currentWeightKg: 18,
      targetWeightKg: 18,
      lifeStage: 'ADULT',
      activityLevel: 'NORMAL',
      bcs: 5,
      mcs: 'NORMAL',
      mealsPerDay: 2,
    });
    const freezer = (await db.storageLocations.where('householdId').equals(hh.id).toArray()).find(
      (l) => l.locationType === 'FREEZER',
    )!;
    const beefLot = await repo.addStockLot(owner.id, {
      householdId: hh.id,
      storageLocationId: freezer.id,
      locationType: 'FREEZER',
      refKind: 'INGREDIENT',
      refId: 'ing-beef-chuck',
      label: 'Hovezi balicek',
      batchCode: 'DP-1',
      initialGrams: 2000,
      initialPortions: 8,
      preparedAt: '2026-12-01T00:00:00Z',
      expiresAt: '2027-01-20T00:00:00Z',
    });

    const generated = await repo.generateAndSaveWeeklyPlan(owner.id, dog.id, '2026-12-10', 3);
    // Log one real feeding so a CONSUMED reservation and an immutable feedingSnapshot exist.
    const logged = await repo.logFeedingEvent(owner.id, {
      householdId: hh.id,
      dogId: dog.id,
      fedAt: '2026-12-10T08:00:00Z',
      items: [
        {
          refKind: 'STOCK_LOT',
          refId: beefLot.id,
          label: beefLot.label,
          grams: 200,
          stockLotId: beefLot.id,
        },
      ],
      notes: 'Ranni miska',
      hadSafetyOverride: false,
    });

    const delRes = await repo.deleteMealPlan(owner.id, generated.plan.id);
    expect(delRes.deletedMealCount).toBe(generated.meals.length);
    expect(delRes.releasedReservationCount).toBeGreaterThan(0);

    expect(await db.mealPlans.get(generated.plan.id)).toBeUndefined();
    expect(await db.plannedMeals.where('mealPlanId').equals(generated.plan.id).count()).toBe(0);

    const remainingActive = await db.stockReservations
      .where('mealPlanId')
      .equals(generated.plan.id)
      .filter((r) => r.status === 'ACTIVE')
      .count();
    expect(remainingActive).toBe(0);

    const consumedLocks = await db.stockReservations
      .where('mealPlanId')
      .equals(generated.plan.id)
      .filter((r) => r.status === 'CONSUMED')
      .toArray();
    expect(consumedLocks.length).toBeGreaterThan(0);

    // Immutable feedingSnapshot MUST remain completely intact!
    expect(await db.feedingSnapshots.get(logged.snapshot.id)).toBeDefined();

    // Sync queue has RELEASE_PLAN_RESERVATIONS and DELETE for meal_plans.
    const queue = await db.syncQueue.toArray();
    expect(queue.some((q) => q.operation === 'RELEASE_PLAN_RESERVATIONS' && q.entityId === generated.plan.id)).toBe(true);
    expect(queue.some((q) => q.operation === 'DELETE' && q.entityTable === 'meal_plans' && q.entityId === generated.plan.id)).toBe(true);
  });

  it('swaps a planned meal ingredient only to same-category eligible in-stock lots, rejects over-allocation, and atomically swaps locks', async () => {
    const owner = await repo.registerLocalUser('swap@barfiq.cz', 'Eva');
    await repo.acceptLegalConsent(owner.id, 'cs');
    const hh = await repo.createHousehold(owner, 'Domov');
    const dog = await repo.createDog(owner.id, {
      householdId: hh.id,
      name: 'Baryk',
      breedId: 'breed-border-collie',
      sex: 'MALE',
      birthDate: '2023-01-01',
      isNeutered: false,
      currentWeightKg: 20,
      targetWeightKg: 20,
      lifeStage: 'ADULT',
      activityLevel: 'NORMAL',
      bcs: 5,
      mcs: 'NORMAL',
      mealsPerDay: 2,
    });
    // Add POULTRY allergy so chicken muscle meat must be rejected as a swap candidate.
    await repo.addDogRestriction(owner.id, {
      dogId: dog.id,
      householdId: hh.id,
      restrictionType: 'CONFIRMED_ALLERGY',
      targetKind: 'ALLERGEN_GROUP',
      ingredientId: null,
      allergenGroup: 'POULTRY',
      notes: 'Alergie na drubez',
    });

    const freezer = (await db.storageLocations.where('householdId').equals(hh.id).toArray()).find(
      (l) => l.locationType === 'FREEZER',
    )!;
    const beefLot = await repo.addStockLot(owner.id, {
      householdId: hh.id,
      storageLocationId: freezer.id,
      locationType: 'FREEZER',
      refKind: 'INGREDIENT',
      refId: 'ing-beef-chuck',
      label: 'Hovezi plec',
      batchCode: 'SW-1',
      initialGrams: 500,
      initialPortions: 2,
      preparedAt: '2026-12-01T00:00:00Z',
      expiresAt: '2027-01-20T00:00:00Z',
    });
    const lambLot = await repo.addStockLot(owner.id, {
      householdId: hh.id,
      storageLocationId: freezer.id,
      locationType: 'FREEZER',
      refKind: 'INGREDIENT',
      refId: 'ing-lamb-shoulder',
      label: 'Jehneci plec',
      batchCode: 'SW-2',
      initialGrams: 300,
      initialPortions: 2,
      preparedAt: '2026-12-01T00:00:00Z',
      expiresAt: '2027-01-25T00:00:00Z',
    });
    const chickenLot = await repo.addStockLot(owner.id, {
      householdId: hh.id,
      storageLocationId: freezer.id,
      locationType: 'FREEZER',
      refKind: 'INGREDIENT',
      refId: 'ing-chicken-breast',
      label: 'Kureci prsa',
      batchCode: 'SW-3',
      initialGrams: 500,
      initialPortions: 2,
      preparedAt: '2026-12-01T00:00:00Z',
      expiresAt: '2027-01-25T00:00:00Z',
    });
    const liverLot = await repo.addStockLot(owner.id, {
      householdId: hh.id,
      storageLocationId: freezer.id,
      locationType: 'FREEZER',
      refKind: 'INGREDIENT',
      refId: 'ing-beef-liver',
      label: 'Hovezi jatra',
      batchCode: 'SW-4',
      initialGrams: 400,
      initialPortions: 4,
      preparedAt: '2026-12-01T00:00:00Z',
      expiresAt: '2027-01-25T00:00:00Z',
    });

    // Create a manual planned meal with 200g beefLot.
    const { plan, meal } = await repo.addManualPlannedMeal(owner.id, {
      householdId: hh.id,
      dogId: dog.id,
      plannedDate: '2026-12-10',
      mealSlot: 1,
      refKind: 'STOCK_LOT',
      refId: beefLot.id,
      label: beefLot.label,
      grams: 200,
    });
    const itemId = meal.items[0].id;

    // 1. Rejects wrong-category swap (muscle -> liver).
    await expect(
      repo.updatePlannedMealItem(owner.id, {
        mealPlanId: plan.id,
        plannedMealId: meal.id,
        itemId,
        nextStockLotId: liverLot.id,
        nextGrams: 150,
      }),
    ).rejects.toThrow(/SWAP_CANDIDATE_INVALID/);

    // 2. Rejects forbidden allergen swap (muscle -> chicken).
    await expect(
      repo.updatePlannedMealItem(owner.id, {
        mealPlanId: plan.id,
        plannedMealId: meal.id,
        itemId,
        nextStockLotId: chickenLot.id,
        nextGrams: 150,
      }),
    ).rejects.toThrow(/SWAP_CANDIDATE_INVALID/);

    // 3. Rejects over-allocation on valid same-category lambLot (> 300g).
    await expect(
      repo.updatePlannedMealItem(owner.id, {
        mealPlanId: plan.id,
        plannedMealId: meal.id,
        itemId,
        nextStockLotId: lambLot.id,
        nextGrams: 350,
      }),
    ).rejects.toThrow(/STOCK_RESERVATION_CONFLICT/);

    // 4. Atomically swaps 200g beefLot -> 250g lambLot and updates reservations cleanly!
    const swapped = await repo.updatePlannedMealItem(owner.id, {
      mealPlanId: plan.id,
      plannedMealId: meal.id,
      itemId,
      nextStockLotId: lambLot.id,
      nextGrams: 250,
    });
    expect(swapped.meal.items[0].refId).toBe(lambLot.id);
    expect(swapped.meal.items[0].grams).toBe(250);

    const beefActiveLocks = await db.stockReservations
      .where('stockLotId')
      .equals(beefLot.id)
      .filter((r) => r.status === 'ACTIVE')
      .toArray();
    const lambActiveLocks = await db.stockReservations
      .where('stockLotId')
      .equals(lambLot.id)
      .filter((r) => r.status === 'ACTIVE')
      .toArray();
    expect(beefActiveLocks).toHaveLength(0);
    expect(lambActiveLocks).toHaveLength(1);
    expect(lambActiveLocks[0].reservedGrams).toBe(250);

    // 5. Same-lot gram adjustment credits back its own 250g lock so increasing to 300g succeeds!
    const adjusted = await repo.updatePlannedMealItem(owner.id, {
      mealPlanId: plan.id,
      plannedMealId: meal.id,
      itemId,
      nextStockLotId: lambLot.id,
      nextGrams: 300,
    });
    expect(adjusted.meal.items[0].grams).toBe(300);
    const lambLocksAfterAdjust = await db.stockReservations
      .where('stockLotId')
      .equals(lambLot.id)
      .filter((r) => r.status === 'ACTIVE')
      .toArray();
    expect(lambLocksAfterAdjust.reduce((s, r) => s + r.reservedGrams, 0)).toBe(300);
  });
});
