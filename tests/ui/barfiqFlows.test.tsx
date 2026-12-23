// We walk through the full BARFiq screens just like a real dog owner clicking buttons on a phone or computer.
// This confirms that legal consent blocks entry, allergies protect automatic menus, and community labels update live.
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../src/App';
import { createBarfiqDatabase } from '../../src/db/barfiqDb';
import i18n from '../../src/i18n';

beforeEach(async () => {
  // We isolate offline UI tests from any developer .env.local Supabase keys so local-mode buttons always render deterministically.
  vi.stubEnv('VITE_SUPABASE_URL', '');
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', '');
  await i18n.changeLanguage('cs');
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.unstubAllEnvs();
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
    await user.type(await screen.findByLabelText(/Jméno psa/i, undefined, { timeout: 5000 }), 'Argo');
    await user.click(screen.getByRole('button', { name: /Přidat psa/i }));

    expect(await screen.findByRole('heading', { name: 'Argo' })).toBeInTheDocument();
    expect(screen.getByText(/MER \/ den/i)).toBeInTheDocument();

    // Default allergy group is POULTRY (Drůbež) with CONFIRMED_ALLERGY.
    await user.click(screen.getByRole('button', { name: /Přidat omezení/i }));
    expect(
      await screen.findByText(
        /Omezení bylo uloženo a aktivováno pro plánovač i deník/i,
        undefined,
        { timeout: 5000 },
      ),
    ).toBeInTheDocument();

    // 3. DoD #3 + v2.2 ILP & Retrospective Shopping: Verify strict stock-only mode (no bypass toggle),
    // clean empty-stock state when stock is empty, and stocked 7-day plan once home stock is added.
    await user.click(within(desktopNav).getByRole('button', { name: 'Plánovač' }));
    expect(await screen.findByText(/Pouze dostupné zásoby \(ILP\)/i)).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: /Pouze dostupné zásoby/i })).not.toBeInTheDocument();
    expect(screen.getByText(/Retrospektivní audit a korekční nákup/i)).toBeInTheDocument();

    // Empty stock -> zero fabricated catalog meals, explicit empty-stock notice shown.
    await user.click(screen.getByRole('button', { name: /Automaticky sestavit 7 dní/i }));
    expect(
      await screen.findByText(/V domácím skladu nejsou žádné volné vhodné zásoby/i, undefined, {
        timeout: 5000,
      }),
    ).toBeInTheDocument();
    expect(screen.queryByText('VHODNÉ')).not.toBeInTheDocument();

    // Add a safe beef stock lot in the Stock tab, then regenerate the weekly plan.
    await user.click(within(desktopNav).getByRole('button', { name: 'Zásoby' }));
    const stockBtn = await screen.findByRole('button', { name: /Přidat zásobu/i }, { timeout: 5000 });
    await waitFor(
      () => {
        const stockSelect = document.getElementById('stock-ing-select') as HTMLSelectElement | null;
        expect(stockSelect).not.toBeNull();
        expect(stockSelect?.disabled).toBe(false);
        expect((stockSelect?.options.length ?? 0)).toBeGreaterThan(0);
      },
      { timeout: 5000 },
    );
    await user.click(stockBtn);
    await waitFor(
      async () => {
        const lots = await db.stockLots.toArray();
        expect(lots.length).toBeGreaterThan(0);
      },
      { timeout: 5000 },
    );

    await user.click(within(desktopNav).getByRole('button', { name: 'Plánovač' }));
    await user.click(screen.getByRole('button', { name: /Automaticky sestavit 7 dní/i }));

    const suitableBadges = await screen.findAllByText('VHODNÉ', undefined, { timeout: 5000 });
    expect(suitableBadges.length).toBeGreaterThan(0);
    expect(screen.queryByText('ZAKÁZÁNO')).not.toBeInTheDocument();
    expect(screen.queryByText('NELZE OVĚŘIT')).not.toBeInTheDocument();
    expect(
      await screen.findByText(/Aktivní rezervační zámky skladu/i, undefined, { timeout: 5000 }),
    ).toBeInTheDocument();

    const shoppingBtn = await screen.findByRole(
      'button',
      { name: /Vytvořit nákupní seznam/i },
      { timeout: 5000 },
    );
    await waitFor(() => expect(shoppingBtn).toBeEnabled(), { timeout: 5000 });
    await user.click(shoppingBtn);
    expect((await screen.findAllByText(/Dokoupit:/i, undefined, { timeout: 5000 })).length).toBeGreaterThan(0);

    // 4. DoD #5: Log a real meal in the diary (form starts hidden until triggered) and verify "neznámé" + Layer 2 bioactives + frozen snapshot.
    await user.click(within(desktopNav).getByRole('button', { name: 'Deník' }));
    const openFormBtn = screen.getByRole('button', { name: /Zapsat krmení/i });
    expect(openFormBtn).toHaveAttribute('aria-expanded', 'false');
    await user.click(openFormBtn);
    await user.click(await screen.findByRole('button', { name: /Uložit krmení/i }));

    expect(await screen.findByText(/Neměnný snapshot/i, undefined, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByText(/Granulární bilance: Ca:P a Omega-3/i)).toBeInTheDocument();
    expect(screen.getByText(/Vrstva 1: Přesné mikroživiny/i)).toBeInTheDocument();
    expect(screen.getByText(/Vrstva 2: Funkční a bioaktivní látky/i)).toBeInTheDocument();
    expect(screen.getAllByText(/neznámé/i).length).toBeGreaterThan(0);

    // 5. DoD #6 + v2.2 Community Safety Filtering: verify catalog list starts collapsed, expands cleanly,
    // and unsafe poultry recipe is hidden by default and locked behind severe warning when revealed.
    await user.click(within(desktopNav).getByRole('button', { name: 'Katalog a účet' }));
    const catalogToggleBtn = await screen.findByRole(
      'button',
      { name: /Zobrazit komunitní produkty/i },
      { timeout: 5000 },
    );
    expect(catalogToggleBtn).toHaveAttribute('aria-expanded', 'false');
    await user.click(catalogToggleBtn);
    // Pre-seeded incomplete derivatives product must display NELZE OVĚŘIT.
    expect((await screen.findAllByText('NELZE OVĚŘIT', undefined, { timeout: 5000 })).length).toBeGreaterThan(0);

    // Unsafe poultry community recipe must be hidden by default for poultry-allergic Argo.
    expect(screen.queryByText(/Drůbeží kloubní miska/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Skryto 1 nebezpečných receptů/i)).toBeInTheDocument();

    // Revealing unsafe recipes locks the poultry recipe behind a severe warning until explicitly acknowledged.
    const hideUnsafeCheckbox = screen.getByLabelText(/Skrýt nebezpečné recepty pro aktivního psa/i);
    await user.click(hideUnsafeCheckbox);
    expect(await screen.findByText(/Drůbeží kloubní miska/i)).toBeInTheDocument();
    expect(screen.getByText(/UZAMČENO: Závažné porušení bezpečnosti/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Uzamčeno kvůli bezpečnosti/i })).toBeDisabled();

    fireEvent.change(screen.getByLabelText(/Značka/i), { target: { value: 'MasoProPsy' } });
    fireEvent.change(screen.getByLabelText(/Název produktu/i), {
      target: { value: 'Hovězí komplet čistý' },
    });
    expect(screen.getByLabelText(/Značka/i)).toHaveValue('MasoProPsy');
    await user.click(screen.getByRole('button', { name: /Přidat komunitní produkt/i }));

    await waitFor(
      async () => {
        const created = await db.catalogItems.filter((c) => c.brand === 'MasoProPsy').toArray();
        expect(created.length).toBe(1);
      },
      { timeout: 5000 },
    );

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

    // 6. v2.2 Localization: switch live from Czech (default) to English and verify translated navigation.
    await user.click(screen.getByRole('button', { name: 'Jazyk' }));
    expect(await within(desktopNav).findByRole('button', { name: 'Diary' })).toBeInTheDocument();
    expect(within(desktopNav).getByRole('button', { name: 'Planner' })).toBeInTheDocument();

    await db.delete();
  }, 60000);
});
