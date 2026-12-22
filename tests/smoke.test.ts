// We verify that the BARFiq root application renders cleanly with an accessible <main> landmark and localized welcome heading (TEST-8).
import React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '../src/App';
import { createBarfiqDatabase } from '../src/db/barfiqDb';
import '../src/i18n';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe('BARFiq application smoke test', () => {
  it('mounts the root app inside a <main> landmark and renders the auth welcome heading', async () => {
    const db = createBarfiqDatabase(`barfiq-smoke-${Date.now()}`);
    render(React.createElement(App, { database: db }));
    expect(await screen.findByRole('main')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument();
    await db.delete();
  });
});
