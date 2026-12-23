// We verify P2 (CUSTOM diet style, manual macro/kcal overrides, interactive meal slot builder)
// and P3 (21-day rolling window button, community product composition v+1, and duplicate merge UI controls).
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../src/App';
import { createBarfiqDatabase } from '../../src/db/barfiqDb';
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

describe('P2 & P3 UI remediation features', () => {
  it('supports CUSTOM diet + meal slot builder, 21-day diary window, and community composition v+1 + duplicate merge', async () => {
    const user = userEvent.setup();
    const db = createBarfiqDatabase(`barfiq-p2-p3-ui-${Date.now()}`);
    render(<App database={db} />);

    // Enter via quick local admin profile and accept legal consent.
    expect(await screen.findByText('Vítejte v BARFiq')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Spustit rychlý lokální profil/i }));
    await user.click(await screen.findByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: /Potvrdit souhlas a vstoupit/i }));

    const desktopNav = await screen.findByRole('navigation', { name: 'Hlavní navigace' });

    // P2: Create a dog with CUSTOM diet style, manual kcal override, and an interactive custom meal slot.
    await user.click(within(desktopNav).getByRole('button', { name: 'Psi a zdraví' }));
    await user.type(await screen.findByLabelText(/Jméno psa/i, undefined, { timeout: 5000 }), 'Luna');
    await user.selectOptions(screen.getByLabelText(/Styl diety/i), 'CUSTOM');

    const kcalInput = screen.getByLabelText(/Vlastní denní kcal/i);
    fireEvent.change(kcalInput, { target: { value: '1440' } });

    await user.click(screen.getByRole('button', { name: /Přidat slot/i }));
    const slotInput = screen.getByPlaceholderText(/Název slotu/i);
    fireEvent.change(slotInput, { target: { value: 'Odpolední kosti' } });

    await user.click(screen.getByRole('button', { name: /Přidat psa/i }));

    await waitFor(
      async () => {
        const dogs = await db.dogs.toArray();
        expect(dogs.length).toBe(1);
        expect(dogs[0].dietStyle).toBe('CUSTOM');
        expect(dogs[0].customDailyKcalOverride).toBe(1440);
        expect(dogs[0].mealSlotRoutines?.[0]?.name).toBe('Odpolední kosti');
      },
      { timeout: 5000 },
    );

    // P3a: Diary 21-day rolling window selector.
    await user.click(within(desktopNav).getByRole('button', { name: 'Deník' }));
    const btn21 = await screen.findByRole('button', { name: '21 dní' });
    expect(btn21).toBeInTheDocument();
    await user.click(btn21);
    expect(await screen.findByText(/Klouzavý průměr za posledních 21 dní/i)).toBeInTheDocument();

    // P3b: Community Catalog composition v+1 and duplicate merge controls (admin profile).
    await user.click(within(desktopNav).getByRole('button', { name: 'Katalog a účet' }));
    const expandCatalogBtn = await screen.findByRole(
      'button',
      { name: /Zobrazit komunitní produkty/i },
      { timeout: 10000 },
    );
    await user.click(expandCatalogBtn);
    const vPlusButtons = await screen.findAllByRole(
      'button',
      { name: /Nová verze složení \(v\+1\)/i },
      { timeout: 15000 },
    );
    expect(vPlusButtons.length).toBeGreaterThan(0);
    await user.click(vPlusButtons[0]);
    await user.click(screen.getByRole('button', { name: /Uložit novou verzi/i }));
    expect(
      await screen.findByText(/Nová verze složení \(v2\) byla uložena/i, undefined, { timeout: 5000 }),
    ).toBeInTheDocument();

    const mergeButtons = await screen.findAllByRole('button', { name: /Sloučit duplikát/i });
    expect(mergeButtons.length).toBeGreaterThan(0);
    await user.click(mergeButtons[0]);
    await user.click(screen.getByRole('button', { name: /Potvrdit sloučení/i }));
    expect(
      await screen.findByText(/Duplicitní produkt byl sloučen do hlavního záznamu/i, undefined, {
        timeout: 5000,
      }),
    ).toBeInTheDocument();
  }, 60000);
});
