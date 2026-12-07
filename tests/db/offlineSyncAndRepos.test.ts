// We verify offline-first Dexie persistence, mandatory legal consent, idempotent stock deductions,
// community verification thresholds, and the 90-day rolling local log retention window.
import { beforeEach, describe, expect, it } from 'vitest';
import { createBarfiqDatabase, type BarfiqDatabase } from '../../src/db/barfiqDb';
import { BarfiqRepository } from '../../src/db/repositories';
import { flushSyncQueue, pruneHistoricalLocalCache } from '../../src/db/syncEngine';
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

    const { plan } = await repo.generateAndSaveWeeklyPlan(owner.id, dog.id, '2026-12-03', 7);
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
  });
});
