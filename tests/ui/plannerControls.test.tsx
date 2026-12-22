// We verify PlannerView delete-day, delete-plan, and category-matched ingredient swap UI controls end-to-end.
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../src/App';
import { createBarfiqDatabase } from '../../src/db/barfiqDb';
import { BarfiqRepository } from '../../src/db/repositories';
import i18n from '../../src/i18n';

beforeEach(async () => {
  vi.stubEnv('VITE_SUPABASE_URL', '');
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', '');
  await i18n.changeLanguage('en');
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.unstubAllEnvs();
});

describe('PlannerView delete day, delete plan, and category-matched swap UI', () => {
  it('supports two-step delete day, category-matched swap with over-allocation rejection, and two-step delete whole plan', async () => {
    const user = userEvent.setup();
    const db = createBarfiqDatabase(`barfiq-planner-ui-${Date.now()}`);
    const repo = new BarfiqRepository(db);
    await repo.ensureReferenceDataSeeded();

    // Seed user, consent, household, dog with POULTRY allergy, and stocked lots across categories.
    const owner = await repo.registerLocalUser('planner-ui@barfiq.cz', 'Planner Owner');
    await repo.acceptLegalConsent(owner.id, 'en');
    const hh = await repo.createHousehold(owner, 'Planner Home');
    const dog = await repo.createDog(owner.id, {
      householdId: hh.id,
      name: 'Nova',
      breedId: 'breed-border-collie',
      sex: 'FEMALE',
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
    await repo.addDogRestriction(owner.id, {
      dogId: dog.id,
      householdId: hh.id,
      restrictionType: 'CONFIRMED_ALLERGY',
      targetKind: 'ALLERGEN_GROUP',
      ingredientId: null,
      allergenGroup: 'POULTRY',
      notes: 'Poultry ban',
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
      label: 'Beef Chuck Pack',
      batchCode: 'UI-1',
      initialGrams: 1000,
      initialPortions: 5,
      preparedAt: '2026-12-01T00:00:00Z',
      expiresAt: '2027-02-01T00:00:00Z',
    });
    const lambLot = await repo.addStockLot(owner.id, {
      householdId: hh.id,
      storageLocationId: freezer.id,
      locationType: 'FREEZER',
      refKind: 'INGREDIENT',
      refId: 'ing-lamb-shoulder',
      label: 'Lamb Shoulder Pack',
      batchCode: 'UI-2',
      initialGrams: 300,
      initialPortions: 2,
      preparedAt: '2026-12-01T00:00:00Z',
      expiresAt: '2027-02-01T00:00:00Z',
    });
    // Forbidden muscle meat (poultry) and wrong-category (liver) must NEVER appear in muscle swap options.
    await repo.addStockLot(owner.id, {
      householdId: hh.id,
      storageLocationId: freezer.id,
      locationType: 'FREEZER',
      refKind: 'INGREDIENT',
      refId: 'ing-chicken-breast',
      label: 'Forbidden Chicken Pack',
      batchCode: 'UI-3',
      initialGrams: 500,
      initialPortions: 2,
      preparedAt: '2026-12-01T00:00:00Z',
      expiresAt: '2027-02-01T00:00:00Z',
    });
    await repo.addStockLot(owner.id, {
      householdId: hh.id,
      storageLocationId: freezer.id,
      locationType: 'FREEZER',
      refKind: 'INGREDIENT',
      refId: 'ing-beef-liver',
      label: 'Beef Liver Pack',
      batchCode: 'UI-4',
      initialGrams: 400,
      initialPortions: 4,
      preparedAt: '2026-12-01T00:00:00Z',
      expiresAt: '2027-02-01T00:00:00Z',
    });

    // Create a 2-day manual plan (2026-12-10 and 2026-12-11) with Beef Chuck Pack.
    const day1 = await repo.addManualPlannedMeal(owner.id, {
      householdId: hh.id,
      dogId: dog.id,
      plannedDate: '2026-12-10',
      mealSlot: 1,
      refKind: 'STOCK_LOT',
      refId: beefLot.id,
      label: beefLot.label,
      grams: 200,
    });
    await repo.addManualPlannedMeal(owner.id, {
      householdId: hh.id,
      dogId: dog.id,
      mealPlanId: day1.plan.id,
      plannedDate: '2026-12-11',
      mealSlot: 1,
      refKind: 'STOCK_LOT',
      refId: beefLot.id,
      label: beefLot.label,
      grams: 200,
    });

    // Also record an immutable feeding snapshot to verify Delete Plan preserves it.
    const fed = await repo.logFeedingEvent(owner.id, {
      householdId: hh.id,
      dogId: dog.id,
      fedAt: '2026-12-09T08:00:00Z',
      items: [
        {
          refKind: 'STOCK_LOT',
          refId: beefLot.id,
          label: beefLot.label,
          grams: 100,
          stockLotId: beefLot.id,
        },
      ],
      notes: 'Past meal',
      hadSafetyOverride: false,
    });

    render(<App database={db} />);

    // Sign in as the seeded local owner.
    fireEvent.change(await screen.findByLabelText(/Email/i), {
      target: { value: owner.email },
    });
    await user.click(screen.getByRole('button', { name: /^Sign in$/i }));

    const desktopNav = await screen.findByRole('navigation', { name: 'Main navigation' });
    await user.click(within(desktopNav).getByRole('button', { name: 'Planner' }));

    // Both days render as separate day cards.
    expect(await screen.findByRole('heading', { name: '2026-12-10' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '2026-12-11' })).toBeInTheDocument();

    // 1. Open Edit / Swap on the first meal item and verify strict candidate filtering.
    const swapButtons = screen.getAllByRole('button', { name: /Edit \/ swap/i });
    await user.click(swapButtons[0]);

    const swapSelect = screen.getByLabelText(/In-stock replacement/i) as HTMLSelectElement;
    const optionTexts = Array.from(swapSelect.options).map((o) => o.textContent ?? '');
    expect(optionTexts.some((t) => t.includes('Beef Chuck Pack'))).toBe(true);
    expect(optionTexts.some((t) => t.includes('Lamb Shoulder Pack'))).toBe(true);
    expect(optionTexts.some((t) => t.includes('Forbidden Chicken Pack'))).toBe(false);
    expect(optionTexts.some((t) => t.includes('Beef Liver Pack'))).toBe(false);

    // Select Lamb Shoulder Pack (300g available) and attempt over-allocation (400g) -> blocked with alert!
    fireEvent.change(swapSelect, { target: { value: lambLot.id } });
    const gramsInput = screen.getAllByLabelText(/Amount \(g\)/i)[0];
    fireEvent.change(gramsInput, { target: { value: '400' } });
    await user.click(screen.getByRole('button', { name: /^Save$/i }));
    expect(await screen.findByText(/Cannot allocate more than 300 g/i)).toBeInTheDocument();

    // Enter valid 250g and save -> item updates to Lamb Shoulder Pack 250 g and manual stock drops to 50 g!
    fireEvent.change(gramsInput, { target: { value: '250' } });
    await user.click(screen.getByRole('button', { name: /^Save$/i }));
    expect(await screen.findByText('250 g')).toBeInTheDocument();
    const day1Card = screen.getByRole('heading', { name: '2026-12-10' }).closest('article')!;
    expect(within(day1Card).getByText(/Lamb Shoulder Pack/i)).toBeInTheDocument();

    // 2. Delete single day (2026-12-10) via two-step confirmation -> only 2026-12-11 remains.
    await user.click(screen.getByRole('button', { name: /Delete planned day 2026-12-10/i }));
    await user.click(screen.getByRole('button', { name: /^Confirm$/i }));
    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: '2026-12-10' })).not.toBeInTheDocument();
    });
    expect(screen.getByRole('heading', { name: '2026-12-11' })).toBeInTheDocument();

    // 3. Delete whole plan via two-step confirmation -> plan removed, snapshots preserved.
    await user.click(screen.getByRole('button', { name: /^Delete plan$/i }));
    await user.click(screen.getByRole('button', { name: /^Confirm$/i }));
    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: '2026-12-11' })).not.toBeInTheDocument();
    });
    expect(await db.feedingSnapshots.get(fed.snapshot.id)).toBeDefined();

    await db.delete();
  }, 60000);
});
