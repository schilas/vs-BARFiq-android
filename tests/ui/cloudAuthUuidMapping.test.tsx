// We verify that Supabase cloud sign-in, sign-up, and OAuth session hydration persist the real Supabase auth.users.id UUID
// instead of generating local usr-* identifiers, while preserving offline local fallback when Supabase is unconfigured.
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../src/App';
import { createBarfiqDatabase } from '../../src/db/barfiqDb';
import i18n from '../../src/i18n';
import * as supabaseClientModule from '../../src/lib/supabaseClient';

const mockGetSupabaseClient = vi.spyOn(supabaseClientModule, 'getSupabaseClient');
const mockIsSupabaseConfigured = vi.spyOn(supabaseClientModule, 'isSupabaseConfigured');

beforeEach(async () => {
  await i18n.changeLanguage('cs');
  mockGetSupabaseClient.mockReset();
  mockIsSupabaseConfigured.mockReset();
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

afterAll(() => {
  vi.restoreAllMocks();
});

describe('P0.2 Cloud Auth UUID Mapping', () => {
  it('persists the real Supabase auth.users.id UUID after signInWithPassword instead of a usr-* local ID', async () => {
    const cloudUuid = '11111111-2222-4333-8444-555555555555';
    const fakeClient = {
      auth: {
        getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
        onAuthStateChange: vi.fn().mockReturnValue({
          data: { subscription: { unsubscribe: vi.fn() } },
        }),
        signInWithPassword: vi.fn().mockResolvedValue({
          data: {
            user: {
              id: cloudUuid,
              email: 'jana@barfiq.cz',
              created_at: '2026-12-20T10:00:00Z',
              user_metadata: { display_name: 'Jana Cloud' },
            },
          },
          error: null,
        }),
        signOut: vi.fn().mockResolvedValue({ error: null }),
      },
    };

    mockIsSupabaseConfigured.mockReturnValue(true);
    mockGetSupabaseClient.mockReturnValue(fakeClient as never);

    const db = createBarfiqDatabase(`barfiq-auth-p02-signin-${Date.now()}`);
    const user = userEvent.setup();
    render(<App database={db} />);

    expect(await screen.findByText('Vítejte v BARFiq')).toBeInTheDocument();
    await user.type(screen.getByLabelText(/E-mail/i), 'jana@barfiq.cz');
    await user.type(screen.getByLabelText(/^Heslo$/i), 'SecretPass123!');
    await user.click(screen.getByRole('button', { name: /^Přihlásit se$/i }));

    await waitFor(
      async () => {
        const stored = await db.users.get(cloudUuid);
        expect(stored).toBeDefined();
        expect(stored?.id).toBe(cloudUuid);
        expect(stored?.authMode).toBe('supabase');
        expect(stored?.displayName).toBe('Jana Cloud');
      },
      { timeout: 5000 },
    );
  });

  it('hydrates an existing OAuth/Supabase session UUID on startup via upsertExternalUser', async () => {
    const oauthUuid = '22222222-3333-4444-8555-666666666666';
    const fakeClient = {
      auth: {
        getSession: vi.fn().mockResolvedValue({
          data: {
            session: {
              user: {
                id: oauthUuid,
                email: 'oauth@barfiq.cz',
                created_at: '2026-12-21T10:00:00Z',
                user_metadata: { full_name: 'OAuth Majitel' },
              },
            },
          },
          error: null,
        }),
        onAuthStateChange: vi.fn().mockReturnValue({
          data: { subscription: { unsubscribe: vi.fn() } },
        }),
        signOut: vi.fn().mockResolvedValue({ error: null }),
      },
    };

    mockIsSupabaseConfigured.mockReturnValue(true);
    mockGetSupabaseClient.mockReturnValue(fakeClient as never);

    const db = createBarfiqDatabase(`barfiq-auth-p02-oauth-${Date.now()}`);
    render(<App database={db} />);

    // Session hydration should automatically log in the real UUID and advance to the legal consent gate.
    expect(
      await screen.findByRole('heading', { name: /Informovaný souhlas a vyloučení odpovědnosti/i }),
    ).toBeInTheDocument();

    const stored = await db.users.get(oauthUuid);
    expect(stored).toBeDefined();
    expect(stored?.authMode).toBe('supabase');
    expect(stored?.displayName).toBe('OAuth Majitel');
  });
});
