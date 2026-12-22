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
