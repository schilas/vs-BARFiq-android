// We confirm the test runner is wired up properly before adding real domain rules.
import { describe, expect, it } from 'vitest';

describe('BARFiq test harness', () => {
  it('provides IndexedDB support in the test environment', () => {
    expect(typeof indexedDB).toBe('object');
  });
});
