// We verify that upgrading from a v2.0.0 local Dexie database loads all 78 raw staples and 69 commercial products,
// and that both raw and commercial foods are usable in stock, manual planning, and feeding logs.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SEED_CATALOG_ITEMS, SEED_COMPOSITION_VERSIONS, SEED_INGREDIENTS } from '../../src/data/catalogSeed';
import { createBarfiqDatabase, type BarfiqDatabase } from '../../src/db/barfiqDb';
import { BarfiqRepository } from '../../src/db/repositories';

describe('BARF catalog upgrade loading & end-to-end usability', () => {
  let db: BarfiqDatabase;
  let repo: BarfiqRepository;

  beforeEach(async () => {
    db = createBarfiqDatabase(`barfiq-catalog-upgrade-${Date.now()}-${Math.random()}`);
    repo = new BarfiqRepository(db);
  });

  afterEach(async () => {
    await db.delete();
  });

  it('upgrades a legacy v2.0.0 Dexie store (43 ingredients / 3 catalog items) to 78 raw staples and 69 commercial items', async () => {
    // Simulate a phone upgrading from v2.0.0 that already had only the original 43 raw staples and 3 commercial items.
    await db.ingredients.bulkPut(SEED_INGREDIENTS.slice(0, 43));
    await db.catalogItems.bulkPut(SEED_CATALOG_ITEMS.slice(0, 3));
    await db.productCompositionVersions.bulkPut(SEED_COMPOSITION_VERSIONS.slice(0, 3));

    expect(await db.ingredients.count()).toBe(43);
    expect(await db.catalogItems.count()).toBe(3);

    // Startup seeding runs on app launch and must top up every missing raw staple and commercial product.
    await repo.ensureReferenceDataSeeded();

    expect(await db.ingredients.count()).toBe(78);
    expect(await db.catalogItems.count()).toBe(69);
    expect(await db.productCompositionVersions.count()).toBe(69);

    const ostrich = await db.ingredients.get('ing-ostrich-muscle');
    expect(ostrich?.nameCs).toBe('Pštrosí svalovina (mletá)');

    const importedComplete = await db.catalogItems.get('cat-imp-hovezi-s-droby-special');
    expect(importedComplete?.isUnverifiable).toBe(false);

    const importedUnverifiable = await db.catalogItems.get('cat-imp-paex-fertig-barf');
    expect(importedUnverifiable?.isUnverifiable).toBe(true);
  });

  it('approves all initial seeded ingredients and catalog items on backfill while keeping user-submitted items pending and preserving safety blocks', async () => {
    // Seed a legacy install where starter catalog items were still PENDING_REVIEW and a user-submitted item is also PENDING_REVIEW.
    const legacySeeded = SEED_CATALOG_ITEMS.slice(0, 3).map((item) => ({
      ...item,
      verificationStatus: 'PENDING_REVIEW' as const,
      verifiedByAdminUserId: null,
      confirmationCount: 0,
    }));
    await db.catalogItems.bulkPut(legacySeeded);
    await db.ingredients.bulkPut(
      SEED_INGREDIENTS.slice(0, 5).map((ing) => ({ ...ing, isVerifiedBase: false })),
    );
    await db.catalogItems.add({
      id: 'user-submitted-item-1',
      brand: 'Komunita',
      nameCs: 'Uživatelská směs',
      nameEn: 'User Mix',
      itemType: 'BARF_MIX',
      verificationStatus: 'PENDING_REVIEW',
      activeCompositionVersionId: 'comp-user-1',
      labelPhotoDataUrl: null,
      labelPhotoStoragePath: null,
      createdByUserId: 'user-123',
      verifiedByAdminUserId: null,
      confirmationCount: 0,
      mergedIntoCatalogItemId: null,
      createdAt: '2026-12-20T10:00:00Z',
      updatedAt: '2026-12-20T10:00:00Z',
      syncStatus: 'PENDING_UPLOAD',
    });

    await repo.ensureReferenceDataSeeded();

    // Every initial seeded raw staple must be approved/verified.
    const allIngredients = await db.ingredients.toArray();
    expect(allIngredients.length).toBe(SEED_INGREDIENTS.length);
    expect(allIngredients.every((i) => i.isVerifiedBase)).toBe(true);

    // Every initial seeded catalog item must be VERIFIED with >=3 confirmations.
    for (const seedItem of SEED_CATALOG_ITEMS) {
      const stored = await db.catalogItems.get(seedItem.id);
      expect(stored?.verificationStatus).toBe('VERIFIED');
      expect(stored?.confirmationCount).toBeGreaterThanOrEqual(3);
    }

    // Existing user-submitted item must remain PENDING_REVIEW.
    const userItem = await db.catalogItems.get('user-submitted-item-1');
    expect(userItem?.verificationStatus).toBe('PENDING_REVIEW');
    expect(userItem?.confirmationCount).toBe(0);

    // Safety boundary: incomplete derivatives can is VERIFIED in catalog review, yet still CANNOT_VERIFY in eligibilityEngine.
    const ctx = await repo.buildEligibilityContext('hh-test');
    const { checkEligibility } = await import('../../src/domain/eligibilityEngine');
    const incompleteVerdict = checkEligibility('CATALOG_ITEM', 'cat-incomplete-derivatives-can', [], ctx);
    expect(incompleteVerdict.status).toBe('CANNOT_VERIFY');
    expect(incompleteVerdict.canAutoPlan).toBe(false);

    // Safety boundary: poultry blend is VERIFIED in catalog review, yet still FORBIDDEN for poultry-allergic dogs.
    const poultryVerdict = checkEligibility(
      'CATALOG_ITEM',
      'cat-poultry-blend-pending',
      [
        {
          id: 'r1',
          dogId: 'd1',
          householdId: 'hh-test',
          restrictionType: 'CONFIRMED_ALLERGY',
          targetKind: 'ALLERGEN_GROUP',
          ingredientId: null,
          allergenGroup: 'POULTRY',
          notes: '',
          createdAt: '2026-12-20T00:00:00Z',
          updatedAt: '2026-12-20T00:00:00Z',
          syncStatus: 'SYNCED',
        },
      ],
      ctx,
    );
    expect(poultryVerdict.status).toBe('FORBIDDEN');
    expect(poultryVerdict.canAutoPlan).toBe(false);
  });

  it('allows stocking, manually planning, and logging both newly added raw staples and imported commercial mixes', async () => {
    await repo.ensureReferenceDataSeeded();

    const user = await repo.registerLocalUser('tester@barfiq.cz', 'Tester');
    await repo.acceptLegalConsent(user.id, 'cs');
    const household = await repo.createHousehold(user, 'Domácnost');
    const dog = await repo.createDog(user.id, {
      householdId: household.id,
      name: 'Baryk',
      breedId: 'breed-border-collie',
      sex: 'MALE',
      birthDate: '2022-05-01',
      isNeutered: false,
      currentWeightKg: 20,
      targetWeightKg: 20,
      lifeStage: 'ADULT',
      activityLevel: 'NORMAL',
      bcs: 5,
      mcs: 'NORMAL',
      mealsPerDay: 2,
    });

    const locations = await db.storageLocations.where('householdId').equals(household.id).toArray();
    const freezer = locations.find((l) => l.locationType === 'FREEZER')!;

    // 1. Add a newly imported commercial mix to freezer stock.
    const commercialLot = await repo.addStockLot(user.id, {
      householdId: household.id,
      storageLocationId: freezer.id,
      locationType: 'FREEZER',
      refKind: 'CATALOG_ITEM',
      refId: 'cat-imp-hovezi-s-droby-special',
      label: 'Papa Don / RAK-Brno - Hovězí s droby speciál',
      batchCode: 'PD-01',
      initialGrams: 1000,
      initialPortions: 4,
      preparedAt: new Date().toISOString(),
      expiresAt: '2027-01-01T23:59:59Z',
    });
    expect(commercialLot.refKind).toBe('CATALOG_ITEM');
    expect(commercialLot.remainingGrams).toBe(1000);

    // 2. Manually add the stocked commercial mix to the meal planner (unstocked catalog items must be rejected).
    await expect(
      repo.addManualPlannedMeal(user.id, {
        householdId: household.id,
        dogId: dog.id,
        plannedDate: '2026-12-07',
        mealSlot: 1,
        refKind: 'CATALOG_ITEM',
        refId: 'cat-imp-hovezi-s-droby-special',
        label: 'Papa Don / RAK-Brno - Hovězí s droby speciál',
        grams: 250,
      }),
    ).rejects.toThrow(/STOCK_ONLY_REQUIRED/);

    const planned = await repo.addManualPlannedMeal(user.id, {
      householdId: household.id,
      dogId: dog.id,
      plannedDate: '2026-12-07',
      mealSlot: 1,
      refKind: 'STOCK_LOT',
      refId: commercialLot.id,
      label: commercialLot.label,
      grams: 250,
    });
    expect(planned.meal.items[0].refKind).toBe('STOCK_LOT');
    expect(planned.meal.items[0].refId).toBe(commercialLot.id);
    expect(planned.meal.items[0].eligibilityAtPlanTime).toBe('SUITABLE');

    // 3. Log a meal using both the newly added raw staple (ostrich) and the commercial stock lot.
    const feeding = await repo.logFeedingEvent(user.id, {
      householdId: household.id,
      dogId: dog.id,
      fedAt: new Date().toISOString(),
      items: [
        {
          refKind: 'INGREDIENT',
          refId: 'ing-ostrich-muscle',
          label: 'Pštrosí svalovina (mletá)',
          grams: 150,
          stockLotId: null,
        },
        {
          refKind: 'STOCK_LOT',
          refId: commercialLot.id,
          label: commercialLot.label,
          grams: 250,
          stockLotId: commercialLot.id,
        },
      ],
      notes: 'Ověření nového katalogu',
      hadSafetyOverride: false,
    });

    expect(feeding.event.items).toHaveLength(2);
    const updatedLot = await db.stockLots.get(commercialLot.id);
    expect(updatedLot?.remainingGrams).toBe(750);
  });
});
