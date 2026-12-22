// We verify that SearchableSelect always keeps its selected choice aligned with visible filtered matches (UX-1 / TEST-2).
import { useState } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import '../../src/i18n';
import { SearchableSelect, type SearchableOption } from '../../src/components/ui/SearchableSelect';

afterEach(() => {
  cleanup();
});

const OPTIONS: SearchableOption[] = [
  { id: 'beef', label: 'Hovězí svalovina', sublabel: 'masné' },
  { id: 'chicken', label: 'Kuřecí prsa', sublabel: 'drůbež' },
  { id: 'salmon', label: 'Losos filet', sublabel: 'ryba' },
  { id: 'lamb', label: 'Jehněčí kýta', sublabel: 'červené' },
  { id: 'duck', label: 'Kachní krky', sublabel: 'kosti' },
  { id: 'turkey', label: 'Krůtí játra', sublabel: 'vnitřnosti' },
  { id: 'carrot', label: 'Mrkev', sublabel: 'zelenina' },
  { id: 'kelp', label: 'Kelpa řasa', sublabel: 'doplněk' },
];

function Harness() {
  const [selected, setSelected] = useState('beef');
  return (
    <div>
      <SearchableSelect
        id="food"
        label="Položka"
        options={OPTIONS}
        value={selected}
        onChange={setSelected}
      />
      <span data-testid="selected-value">{selected}</span>
    </div>
  );
}

describe('SearchableSelect', () => {
  it('auto-syncs selected state to the first visible match when filtering hides the prior choice', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    expect(screen.getByTestId('selected-value')).toHaveTextContent('beef');
    const searchInput = screen.getByRole('searchbox');
    await user.type(searchInput, 'losos');

    expect(screen.getByTestId('selected-value')).toHaveTextContent('salmon');
    expect(screen.getByRole('combobox')).toHaveValue('salmon');
  });

  it('shows a localized empty state and disables the dropdown when zero options match', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    const searchInput = screen.getByRole('searchbox');
    await user.type(searchInput, 'neexistujici-surovina');

    expect(screen.getByRole('combobox')).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent(/Žádné odpovídající položky|No matching items/i);
  });
});
