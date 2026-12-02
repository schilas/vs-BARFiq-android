// We walk through the full BARFiq screens just like a real dog owner clicking buttons on a phone or computer.
// This confirms that legal consent blocks entry, allergies protect automatic menus, and community labels update live.
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '../../src/App';
import { createBarfiqDatabase } from '../../src/db/barfiqDb';
import '../../src/i18n';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe('BARFiq end-to-end Czech UI flows', () => {
  it('blocks access behind legal consent, creates an allergic dog, builds a safe weekly plan, logs a meal, and verifies a community product', async () => {
    const user = userEvent.setup();
    const db = createBarfiqDatabase(`barfiq-ui-e2e-${Date.now()}`);

    render(<App database={db} />);

    // 1. DoD #1: Sign in and verify the liability waiver blocks access until checked and confirmed.
    expect(await screen.findByText('Vítejte v BARFiq')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Spustit rychlý lokální profil/i }));

    expect(
      await screen.findByRole('heading', { name: /Informovaný souhlas a vyloučení odpovědnosti/i }),
    ).toBeInTheDocument();

    const confirmBtn = screen.getByRole('button', { name: /Potvrdit souhlas a vstoupit/i });
    expect(confirmBtn).toBeDisabled();

    await user.click(screen.getByRole('checkbox'));
    expect(confirmBtn).toBeEnabled();
    await user.click(confirmBtn);

    // Main 5-destination navigation is now unlocked.
    const desktopNav = await screen.findByRole('navigation', { name: 'Hlavní navigace' });
    expect(within(desktopNav).getByRole('button', { name: 'Deník' })).toBeInTheDocument();
    expect(within(desktopNav).getByRole('button', { name: 'Plánovač' })).toBeInTheDocument();
    expect(within(desktopNav).getByRole('button', { name: 'Zásoby' })).toBeInTheDocument();
    expect(within(desktopNav).getByRole('button', { name: 'Psi a zdraví' })).toBeInTheDocument();
    expect(within(desktopNav).getByRole('button', { name: 'Katalog a účet' })).toBeInTheDocument();

    // 2. DoD #2: Create a dog profile and register a confirmed poultry allergy.
    await user.click(within(desktopNav).getByRole('button', { name: 'Psi a zdraví' }));
    await user.type(screen.getByLabelText(/Jméno psa/i), 'Argo');
    await user.click(screen.getByRole('button', { name: /Přidat psa/i }));

    expect(await screen.findByRole('heading', { name: 'Argo' })).toBeInTheDocument();
    expect(screen.getByText(/MER \/ den/i)).toBeInTheDocument();

    // Default allergy group is POULTRY (Drůbež) with CONFIRMED_ALLERGY.
    await user.click(screen.getByRole('button', { name: /Přidat omezení/i }));
    expect(
      await screen.findByText(/Omezení bylo uloženo a aktivováno pro plánovač i deník/i),
    ).toBeInTheDocument();

    // 3. DoD #3: Generate a deterministic 7-day meal plan and stock-deducted shopping list.
    await user.click(within(desktopNav).getByRole('button', { name: 'Plánovač' }));
    await user.click(screen.getByRole('button', { name: /Automaticky sestavit 7 dní/i }));

    const suitableBadges = await screen.findAllByText('VHODNÉ', undefined, { timeout: 5000 });
    expect(suitableBadges.length).toBeGreaterThan(0);
    expect(screen.queryByText('ZAKÁZÁNO')).not.toBeInTheDocument();
    expect(screen.queryByText('NELZE OVĚŘIT')).not.toBeInTheDocument();

    const shoppingBtn = await screen.findByRole(
      'button',
      { name: /Vytvořit nákupní seznam/i },
      { timeout: 5000 },
    );
    await waitFor(() => expect(shoppingBtn).toBeEnabled(), { timeout: 5000 });
    await user.click(shoppingBtn);
    expect((await screen.findAllByText(/Dokoupit:/i, undefined, { timeout: 5000 })).length).toBeGreaterThan(0);

    // 4. DoD #5: Log a real meal in the diary and verify "neznámé" + Layer 2 bioactives + frozen snapshot.
    await user.click(within(desktopNav).getByRole('button', { name: 'Deník' }));
    await user.click(screen.getByRole('button', { name: /Zapsat krmení/i }));

    expect(await screen.findByText(/Neměnný snapshot/i, undefined, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByText(/Vrstva 1: Přesné mikroživiny/i)).toBeInTheDocument();
    expect(screen.getByText(/Vrstva 2: Funkční a bioaktivní látky/i)).toBeInTheDocument();
    expect(screen.getAllByText(/neznámé/i).length).toBeGreaterThan(0);

    // 5. DoD #6: Submit a community product and verify PENDING_REVIEW -> VERIFIED admin promotion.
    await user.click(within(desktopNav).getByRole('button', { name: 'Katalog a účet' }));
    // Pre-seeded incomplete derivatives product must display NELZE OVĚŘIT.
    expect((await screen.findAllByText('NELZE OVĚŘIT', undefined, { timeout: 5000 })).length).toBeGreaterThan(0);

    await user.type(screen.getByLabelText(/Značka/i), 'MasoProPsy');
    await user.type(screen.getByLabelText(/Název produktu/i), 'Hovězí komplet čistý');
    await user.click(screen.getByRole('button', { name: /Přidat komunitní produkt/i }));

    expect(
      await screen.findByText(/MasoProPsy - Hovězí komplet čistý/i, undefined, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/Čeká na schválení/i).length).toBeGreaterThan(0);

    const adminVerifyButtons = screen.getAllByRole('button', { name: /Schválit jako admin/i });
    await user.click(adminVerifyButtons[adminVerifyButtons.length - 1]);
    expect(
      await screen.findByText(
        /Produkt schválen administrátorem jako Ověřený komunitní údaj/i,
        undefined,
        { timeout: 5000 },
      ),
    ).toBeInTheDocument();

    await db.delete();
  }, 20000);
});
