// We provide instant typeahead filtering whenever a picker has more than 7 choices (Hick's Law Rule 2.4).
// Whenever the search narrows the list, we keep the chosen item locked to a visible match so a user never logs the wrong food.
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Search } from 'lucide-react';

export interface SearchableOption {
  id: string;
  label: string;
  sublabel?: string;
}

interface SearchableSelectProps {
  id: string;
  label: string;
  options: SearchableOption[];
  value: string;
  onChange: (id: string) => void;
  placeholder?: string;
  emptyLabel?: string;
}

function normalizeSearch(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function SearchableSelect({
  id,
  label,
  options,
  value,
  onChange,
  placeholder = 'Hledat...',
  emptyLabel,
}: SearchableSelectProps) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = normalizeSearch(query);
    if (!q) {
      return options;
    }
    return options.filter(
      (opt) =>
        normalizeSearch(opt.label).includes(q) ||
        (opt.sublabel ? normalizeSearch(opt.sublabel).includes(q) : false),
    );
  }, [options, query]);

  // If filtering hides the previously chosen item, we automatically switch the chosen value to the first visible match
  // so what the user sees in the dropdown is always what gets saved.
  useEffect(() => {
    if (filtered.length > 0 && !filtered.some((opt) => opt.id === value)) {
      onChange(filtered[0].id);
    }
  }, [filtered, onChange, value]);

  const noMatchText = emptyLabel ?? t('app.noMatchingItems', 'Žádné odpovídající položky');
  const hasMatches = filtered.length > 0;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={`${id}-select`} className="text-sm font-medium">
        {label}
      </label>
      {options.length > 7 && (
        <div className="relative">
          <Search
            size={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 opacity-60"
            aria-hidden="true"
          />
          <input
            id={`${id}-search`}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={placeholder}
            aria-label={`${label} - ${placeholder}`}
            className="aura-input pl-9"
          />
        </div>
      )}
      <select
        id={`${id}-select`}
        value={hasMatches ? value : ''}
        onChange={(e) => onChange(e.target.value)}
        disabled={!hasMatches}
        className="aura-input"
      >
        {hasMatches ? (
          filtered.map((opt) => (
            <option key={opt.id} value={opt.id}>
              {opt.sublabel ? `${opt.label} (${opt.sublabel})` : opt.label}
            </option>
          ))
        ) : (
          <option value="" disabled>
            {noMatchText}
          </option>
        )}
      </select>
      {!hasMatches && (
        <p role="status" className="text-xs opacity-80">
          {noMatchText}
        </p>
      )}
    </div>
  );
}
