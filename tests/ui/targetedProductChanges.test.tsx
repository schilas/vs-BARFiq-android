// We verify Tasks 1, 3, and 4 end-to-end across UI screens:
// - Task 1: Zero Supabase settings/config controls exposed in Settings/Catalog or Auth UI.
// - Task 3: Diary entry form starts hidden behind a trigger button, opens/closes cleanly, prefills from active meal plan, and consumes ACTIVE reservations.
// - Task 4: Daily portion splitting presets + custom validation + immutable dogProfileVersion + slot labels in PlannerView and Diary picker.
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
  await i18n.changeLanguage('cs');
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.unstubAllEnvs();
});

describe('Targeted Product Changes (Tasks 1, 3, 4)', () => {
  it('removes all Supabase config controls from Auth & Catalog/Settings UI while keeping account maintenance intact (Task 1)', async () => {
    const user = userEvent.setup();
    const db = createBarfiqDatabase(`barfiq-task1-ui-${Date.now()}`);
    render(<App database={db} />);

    // Auth gate should not expose Supabase URL, keys, or instructions to configure Supabase.
    expect(await screen.findByText('Vítejte v BARFiq')).toBeInTheDocument();
    expect(screen.queryByText(/Supabase/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Supabase/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Spustit rychlý lokální profil/i }));
    await user.click(await screen.findByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: /Potvrdit souhlas a vstoupit/i }));

    const desktopNav = await screen.findByRole('navigation', { name: 'Hlavní navigace' });
    await user.click(within(desktopNav).getByRole('button', { name: 'Katalog a účet' }));

    // Account, Consent & Maintenance card is present, while all Supabase config inputs/buttons are gone.
    expect(
      await screen.findByRole('heading', { name: /Účet, souhlas a údržba/i }, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText(/Supabase URL/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Supabase Publishable Key/i)).not.toBeInTheDocument();
    expect(screen.queryByPlaceholderText(/supabase\.co/i)).not.toBeInTheDocument();
    expect(screen.queryByPlaceholderText(/sb_publishable_/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Uložit cloudové připojení/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Odhlásit se/i })).toBeInTheDocument();

    await db.delete();
  });

  it('hides Diary form by default, validates & saves 2x/day split routine as a new dogProfileVersion, propagates slot labels to Planner and Diary picker, and consumes ACTIVE reservation on submit (Tasks 3 & 4)', async () => {
    const user = userEvent.setup();
    const db = createBarfiqDatabase(`barfiq-task34-ui-${Date.now()}`);
    const repo = new BarfiqRepository(db);
    await repo.ensureReferenceDataSeeded();

    render(<App database={db} />);
    await user.click(await screen.findByRole('button', { name: /Spustit rychlý lokální profil/i }));
    await user.click(await screen.findByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: /Potvrdit souhlas a vstoupit/i }));

    const desktopNav = await screen.findByRole('navigation', { name: 'Hlavní navigace' });

    // Create dog Argo
    await user.click(within(desktopNav).getByRole('button', { name: 'Psi a zdraví' }));
    await user.type(await screen.findByLabelText(/Jméno psa/i, undefined, { timeout: 5000 }), 'Argo');
    await user.click(screen.getByRole('button', { name: /Přidat psa/i }));
    expect(await screen.findByRole('heading', { name: 'Argo' })).toBeInTheDocument();

    // Verify Diary form starts collapsed, shows empty-plan notice when opened, and closes via button & Escape.
    await user.click(within(desktopNav).getByRole('button', { name: 'Deník' }));
    const openBtn = await screen.findByRole('button', { name: /Zapsat krmení/i });
    expect(openBtn).toHaveAttribute('aria-expanded', 'false');
    expect(document.getElementById('diary-entry-panel')).toBeNull();
    // Rolling nutrition and history are visible immediately while form is collapsed.
    expect(screen.getByText(/Poslední krmné záznamy/i)).toBeInTheDocument();
    expect(screen.getByText(/Granulární bilance: Ca:P a Omega-3/i)).toBeInTheDocument();

    await user.click(openBtn);
    expect(openBtn).toHaveAttribute('aria-expanded', 'true');
    expect(document.getElementById('diary-entry-panel')).not.toBeNull();
    expect(
      screen.getByText(/Pro tohoto psa zatím není aktivní jídelníček/i),
    ).toBeInTheDocument();

    // Close via Escape key
    fireEvent.keyDown(document.getElementById('diary-entry-panel')!, { key: 'Escape' });
    expect(document.getElementById('diary-entry-panel')).toBeNull();

    // Task 4: Configure 2x/day split (Morning Bones & Sides / Afternoon Muscle & Offal) on active dog
    await user.click(within(desktopNav).getByRole('button', { name: 'Psi a zdraví' }));
    const dogs = await db.dogs.toArray();
    const dog = dogs[0];
    const initialVersions = await db.dogProfileVersions.where('dogId').equals(dog.id).count();

    // Click the 2x/day Bones+Sides preset on the active dog editor (second matching button on page)
    const presetButtons = await screen.findAllByRole('button', {
      name: /2x denně: Ráno kosti a přílohy/i,
    });
    await user.click(presetButtons[presetButtons.length - 1]);

    // Remove slot 1 to trigger validation failure when saving missing required categories (Bones/Plant)
    const removeButtons = screen.getAllByRole('button', { name: /Odebrat slot/i });
    await user.click(removeButtons[0]);
    await user.click(screen.getByRole('button', { name: /Uložit styl diety a sloty/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/Každá aktivní složka musí být alespoň v jednom slotu/i);

    // Re-apply valid 2x/day Bones+Sides morning / Afternoon Meat+Offal preset and save -> creates new dogProfileVersion
    await user.click(presetButtons[presetButtons.length - 1]);
    await user.click(screen.getByRole('button', { name: /Uložit styl diety a sloty/i }));
    expect(
      await screen.findByText(/Styl diety a denní sloty uloženy jako nová verze profilu/i),
    ).toBeInTheDocument();

    await waitFor(async () => {
      const nextVersions = await db.dogProfileVersions.where('dogId').equals(dog.id).count();
      expect(nextVersions).toBe(initialVersions + 1);
    });

    // Stock home freezer with beef, lamb ribs (bones), liver, kidney, and pumpkin so the 2x/day split plans cleanly
    const currentUser = (await db.users.toArray())[0];
    const locations = await db.storageLocations.where('householdId').equals(dog.householdId).toArray();
    const freezer = locations.find((l) => l.locationType === 'FREEZER')!;
    const stockSpecs = [
      { refId: 'ing-beef-chuck', label: 'Hovězí svalovina' },
      { refId: 'ing-lamb-ribs', label: 'Jehněčí žebra' },
      { refId: 'ing-beef-liver', label: 'Hovězí játra' },
      { refId: 'ing-beef-kidney', label: 'Hovězí ledviny' },
      { refId: 'ing-pumpkin', label: 'Dýně' },
    ];
    for (const spec of stockSpecs) {
      await repo.addStockLot(currentUser.id, {
        householdId: dog.householdId,
        storageLocationId: freezer.id,
        locationType: 'FREEZER',
        refKind: 'INGREDIENT',
        refId: spec.refId,
        label: spec.label,
        batchCode: `B-${spec.refId}`,
        initialGrams: 5000,
        initialPortions: 10,
        preparedAt: new Date().toISOString(),
        expiresAt: '2027-06-01T23:59:59Z',
      });
    }

    // Generate weekly plan in PlannerView and verify custom slot labels appear
    await user.click(within(desktopNav).getByRole('button', { name: 'Plánovač' }));
    const autoGenBtn = await screen.findByRole(
      'button',
      { name: /Automaticky sestavit 7 dní/i },
      { timeout: 5000 },
    );
    await user.click(autoGenBtn);
    expect(
      (await screen.findAllByText(/Ráno: Kosti a přílohy/i, undefined, { timeout: 5000 })).length,
    ).toBeGreaterThan(0);
    expect(
      (await screen.findAllByText(/Odpoledne: Maso a vnitřnosti/i, undefined, { timeout: 5000 })).length,
    ).toBeGreaterThan(0);

    // Return to Diary, open entry form, pick a predefined planned portion, submit, and confirm reservation becomes CONSUMED
    await user.click(within(desktopNav).getByRole('button', { name: 'Deník' }));
    await user.click(screen.getByRole('button', { name: /Zapsat krmení/i }));

    expect(await screen.findByText(/Předvyplnit z aktivního jídelníčku/i)).toBeInTheDocument();
    expect(screen.getByText(/Ráno: Kosti a přílohy/i)).toBeInTheDocument();
    expect(screen.getByText(/Odpoledne: Maso a vnitřnosti/i)).toBeInTheDocument();

    const bonePortionBtn = screen.getByRole('button', { name: /Jehněčí žebra/i });
    await user.click(bonePortionBtn);
    expect(bonePortionBtn).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByLabelText(/Poznámka ke krmení/i)).toHaveValue('Ráno: Kosti a přílohy');

    await user.click(screen.getByRole('button', { name: /Uložit krmení/i }));
    expect(await screen.findByText(/Neměnný snapshot/i, undefined, { timeout: 5000 })).toBeInTheDocument();

    await waitFor(async () => {
      const consumed = await db.stockReservations
        .where('dogId')
        .equals(dog.id)
        .filter((r) => r.status === 'CONSUMED')
        .toArray();
      expect(consumed.length).toBeGreaterThanOrEqual(1);
    });

    await db.delete();
  }, 60000);
});
