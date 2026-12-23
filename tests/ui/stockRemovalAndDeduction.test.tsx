// We verify that StockAndRecipesView lets owners deduct partial grams (with validation)
// and remove a full stock lot via two-step confirmation showing active reservation warnings.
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

describe('Stock removal & partial gram deduction UI', () => {
  it('supports partial gram deduction and two-step full lot removal with active reservation warning', async () => {
    const user = userEvent.setup();
    const db = createBarfiqDatabase(`barfiq-stock-ui-${Date.now()}`);
    render(<App database={db} />);

    // Sign in and accept consent.
    await user.click(await screen.findByRole('button', { name: /Spustit rychlý lokální profil/i }));
    await user.click(await screen.findByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: /Potvrdit souhlas a vstoupit/i }));

    const desktopNav = await screen.findByRole('navigation', { name: 'Hlavní navigace' });

    // Create a dog so we can generate a weekly plan that locks part of the stock lot.
    await user.click(within(desktopNav).getByRole('button', { name: 'Psi a zdraví' }));
    await user.type(await screen.findByLabelText(/Jméno psa/i, undefined, { timeout: 5000 }), 'Baryk');
    await user.click(screen.getByRole('button', { name: /Přidat psa/i }));
    expect(await screen.findByRole('heading', { name: 'Baryk' })).toBeInTheDocument();

    // Add a 1000 g beef stock lot in Zásoby.
    await user.click(within(desktopNav).getByRole('button', { name: 'Zásoby' }));
    const addStockBtn = await screen.findByRole('button', { name: /Přidat zásobu/i }, { timeout: 5000 });
    await waitFor(() => {
      const sel = document.getElementById('stock-ing-select') as HTMLSelectElement | null;
      expect(sel && sel.options.length > 0).toBe(true);
    });
    await user.click(addStockBtn);
    expect(await screen.findByText('1000 g')).toBeInTheDocument();

    // Create a weekly plan so ACTIVE reservations lock grams on this lot.
    await user.click(within(desktopNav).getByRole('button', { name: 'Plánovač' }));
    await user.click(await screen.findByRole('button', { name: /Automaticky sestavit 7 dní/i }));
    expect(
      await screen.findByText(/Aktivní rezervační zámky skladu/i, undefined, { timeout: 5000 }),
    ).toBeInTheDocument();

    // Return to Zásoby: deduct 100 g partially first.
    await user.click(within(desktopNav).getByRole('button', { name: 'Zásoby' }));
    const deductBtn = await screen.findByRole('button', { name: /Odečíst gramy/i });
    await user.click(deductBtn);

    const deductInput = screen.getByLabelText(/Odečíst množství \(g\)/i);
    fireEvent.change(deductInput, { target: { value: '100' } });
    await user.click(screen.getByRole('button', { name: /Potvrdit odečet/i }));

    expect(await screen.findByText('900 g', undefined, { timeout: 5000 })).toBeInTheDocument();

    // Now trigger full removal: two-step confirmation must warn about active reservations.
    const removeBtn = screen.getByRole('button', { name: /Odebrat ze skladu/i });
    await user.click(removeBtn);

    expect(
      await screen.findByText(/Tato šarže má aktivní rezervaci/i, undefined, { timeout: 5000 }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Potvrdit odebrání/i }));

    // Lot disappears from active stock list.
    expect(await screen.findByText(/Sklad je prázdný/i, undefined, { timeout: 5000 })).toBeInTheDocument();

    await db.delete();
  }, 60000);
});
