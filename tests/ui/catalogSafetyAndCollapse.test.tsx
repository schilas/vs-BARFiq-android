// We verify that the Community Commercial Products list in Catalog & Account starts collapsed
// behind an accessible toggle button showing the item count, expands/collapses cleanly,
// and displays a concise 1-line explanation next to NELZE OVĚŘIT items.
import { cleanup, render, screen, within } from '@testing-library/react';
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

describe('Catalog collapsible commercial products & CANNOT_VERIFY reason UX', () => {
  it('renders community products collapsed by default, toggles cleanly via aria-expanded, and shows concise CANNOT_VERIFY reasons', async () => {
    const user = userEvent.setup();
    const db = createBarfiqDatabase(`barfiq-catalog-collapse-ui-${Date.now()}`);
    render(<App database={db} />);

    // Enter via quick local admin profile and accept legal consent.
    await user.click(await screen.findByRole('button', { name: /Spustit rychlý lokální profil/i }));
    await user.click(await screen.findByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: /Potvrdit souhlas a vstoupit/i }));

    const desktopNav = await screen.findByRole('navigation', { name: 'Hlavní navigace' });
    await user.click(within(desktopNav).getByRole('button', { name: 'Katalog a účet' }));

    // Toggle button must start collapsed and show the total commercial product count (69).
    const toggleBtn = await screen.findByRole(
      'button',
      { name: /Zobrazit komunitní produkty \(69\)/i },
      { timeout: 10000 },
    );
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'false');
    expect(toggleBtn).toHaveAttribute('aria-controls', 'community-products-list');
    expect(screen.queryByText(/Vetamix - Hovězí komplet BARF/i)).not.toBeInTheDocument();

    // Expand the catalog list.
    await user.click(toggleBtn);
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'true');
    expect(toggleBtn).toHaveTextContent(/Skrýt komunitní produkty \(69\)/i);

    const listRegion = document.getElementById('community-products-list');
    expect(listRegion).not.toBeNull();
    expect(within(listRegion!).getByText(/Vetamix - Hovězí komplet BARF/i)).toBeInTheDocument();
    expect(
      within(listRegion!).getByText(/Papa Don - 100% Zelenina mix \(9 druhů, bez obilovin\)/i),
    ).toBeInTheDocument();

    // Every CANNOT_VERIFY item must show a concise 1-line explanation clarifying why it cannot be verified.
    expect(
      within(listRegion!).getAllByText(
        /Etiketa uvádí obecné živočišné deriváty/i,
      ).length,
    ).toBeGreaterThan(0);
    expect(
      within(listRegion!).getAllByText(
        /Etiketa neuvádí přesný druh masa nebo všech surovin/i,
      ).length,
    ).toBeGreaterThan(0);
    expect(
      within(listRegion!).getAllByText(
        /Složení nemá uvedené přesné poměry/i,
      ).length,
    ).toBeGreaterThan(0);

    // Collapse again and confirm cards are hidden.
    await user.click(toggleBtn);
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText(/Vetamix - Hovězí komplet BARF/i)).not.toBeInTheDocument();

    await db.delete();
  }, 60000);
});
