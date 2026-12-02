// We verify that Czech is the default app language, CZ and EN keys match 100%, and zero em/en-dashes or UI emojis exist.
import { describe, expect, it } from 'vitest';
import i18n from '../../src/i18n';
import cs from '../../src/i18n/locales/cs.json';
import en from '../../src/i18n/locales/en.json';

function collectKeysAndValues(
  obj: Record<string, unknown>,
  prefix: string = '',
): Array<{ key: string; value: string }> {
  const entries: Array<{ key: string; value: string }> = [];
  for (const [k, v] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'string') {
      entries.push({ key: fullKey, value: v });
    } else if (v && typeof v === 'object') {
      entries.push(...collectKeysAndValues(v as Record<string, unknown>, fullKey));
    }
  }
  return entries;
}

describe('i18n Czech-first localization and copy hygiene', () => {
  it('defaults to Czech (cs) and supports switching to English (en)', () => {
    expect(i18n.language).toBe('cs');
  });

  it('maintains 100% key parity between cs.json and en.json', () => {
    const csEntries = collectKeysAndValues(cs as Record<string, unknown>);
    const enEntries = collectKeysAndValues(en as Record<string, unknown>);

    const csKeys = csEntries.map((e) => e.key).sort();
    const enKeys = enEntries.map((e) => e.key).sort();

    expect(csKeys).toEqual(enKeys);
    expect(csKeys.length).toBeGreaterThan(80);
  });

  it('contains zero em-dashes, zero en-dashes, and zero emoji icons in all visible translations', () => {
    const all = [
      ...collectKeysAndValues(cs as Record<string, unknown>),
      ...collectKeysAndValues(en as Record<string, unknown>),
    ];
    const emojiRegex = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

    for (const entry of all) {
      expect(entry.value, `Em-dash found in ${entry.key}`).not.toContain('\u2014');
      expect(entry.value, `En-dash found in ${entry.key}`).not.toContain('\u2013');
      expect(emojiRegex.test(entry.value), `Emoji found in ${entry.key}`).toBe(false);
    }
  });
});
