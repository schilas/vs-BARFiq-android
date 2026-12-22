// We gate the entire app behind authentication and an unbypassable versioned legal disclaimer consent screen (DoD #1).
// Source: https://supabase.com/docs/reference/javascript/auth-signinwithpassword
import { useState } from 'react';
import { Eye, EyeOff, Globe, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAppContext } from '../../context/AppContext';
import { getSupabaseClient, isSupabaseConfigured } from '../../lib/supabaseClient';
import { LEGAL_CONSENT_VERSION } from '../../types/domain';

export function AuthAndConsentGate() {
  const { t } = useTranslation();
  const {
    currentUser,
    hasConsent,
    signInLocal,
    signInExternal,
    acceptConsentNow,
    locale,
    setLocale,
  } = useAppContext();

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cloudReady = isSupabaseConfigured();

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    if (!email.trim() || !email.includes('@')) {
      setError('Zadejte platnou e-mailovou adresu.');
      return;
    }

    setBusy(true);
    try {
      const client = getSupabaseClient();
      if (client) {
        if (mode === 'signup') {
          const { data, error: signUpErr } = await client.auth.signUp({
            email: email.trim(),
            password,
            options: { data: { display_name: displayName.trim() } },
          });
          if (signUpErr) throw signUpErr;
          if (data.user) {
            await signInExternal({
              id: data.user.id,
              email: data.user.email ?? email.trim(),
              displayName: displayName.trim() || (data.user.email ?? email.trim()).split('@')[0],
              createdAt: data.user.created_at,
            });
          }
        } else {
          const { data, error: signInErr } = await client.auth.signInWithPassword({
            email: email.trim(),
            password,
          });
          if (signInErr) throw signInErr;
          if (data.user) {
            const metaDisplayName =
              typeof data.user.user_metadata?.display_name === 'string'
                ? data.user.user_metadata.display_name
                : typeof data.user.user_metadata?.full_name === 'string'
                  ? data.user.user_metadata.full_name
                  : '';
            await signInExternal({
              id: data.user.id,
              email: data.user.email ?? email.trim(),
              displayName:
                displayName.trim() ||
                metaDisplayName ||
                (data.user.email ?? email.trim()).split('@')[0],
              createdAt: data.user.created_at,
            });
          }
        }
      } else {
        await signInLocal(email.trim(), displayName.trim() || email.split('@')[0]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('auth.signInFailed'));
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    const client = getSupabaseClient();
    if (!client) {
      setError(t('auth.googleRequiresCloud'));
      return;
    }
    const { error: oauthErr } = await client.auth.signInWithOAuth({ provider: 'google' });
    if (oauthErr) {
      setError(oauthErr.message);
    }
  };

  const handlePasswordReset = async () => {
    setError(null);
    setMessage(null);
    if (!email.trim()) {
      setError(t('auth.resetEmailRequired'));
      return;
    }
    const client = getSupabaseClient();
    if (!client) {
      setError(t('auth.resetRequiresCloud'));
      return;
    }
    const { error: resetErr } = await client.auth.resetPasswordForEmail(email.trim());
    if (resetErr) {
      setError(resetErr.message);
    } else {
      setMessage(t('auth.resetSent'));
    }
  };

  // Step 2: Mandatory Legal Liability Waiver Gate (cannot be skipped)
  if (currentUser && !hasConsent) {
    return (
      <main
        className="flex min-h-[100dvh] items-center justify-center p-4"
        style={{
          background: 'linear-gradient(180deg, #0A5E4E 0%, #093B33 100%)',
          color: '#F0EDE4',
        }}
      >
        <section
          aria-labelledby="consent-heading"
          className="w-full max-w-xl rounded-xl border p-6 shadow-lg"
          style={{
            backgroundColor: 'var(--bg-surface)',
            color: 'var(--text-primary)',
            borderColor: '#D8C08A',
          }}
        >
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <ShieldAlert size={26} style={{ color: '#0A5E4E' }} aria-hidden="true" />
              <div>
                <h1 id="consent-heading" className="m-0 text-xl font-bold">
                  {t('consent.title')}
                </h1>
                <p className="m-0 text-xs" style={{ color: 'var(--text-muted)' }}>
                  {t('consent.versionLabel', { version: LEGAL_CONSENT_VERSION })}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setLocale(locale === 'cs' ? 'en' : 'cs')}
              className="aura-btn-secondary text-xs"
            >
              <Globe size={15} aria-hidden="true" />
              <span>{locale.toUpperCase()}</span>
            </button>
          </div>

          <p className="mb-3 text-sm leading-relaxed">{t('consent.bodyIntro')}</p>
          <ul className="mb-5 list-disc space-y-2 pl-5 text-sm" style={{ color: 'var(--text-secondary)' }}>
            <li>{t('consent.point1')}</li>
            <li>{t('consent.point2')}</li>
            <li>{t('consent.point3')}</li>
          </ul>

          <label className="mb-5 flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 text-sm" style={{ borderColor: 'var(--border-strong)' }}>
            <input
              id="legal-consent-checkbox"
              type="checkbox"
              checked={consentChecked}
              onChange={(e) => setConsentChecked(e.target.checked)}
              className="mt-1 h-5 w-5 shrink-0 accent-[#0A5E4E]"
            />
            <span>{t('consent.checkboxLabel')}</span>
          </label>

          <button
            type="button"
            disabled={!consentChecked || busy}
            onClick={async () => {
              setBusy(true);
              try {
                await acceptConsentNow();
              } finally {
                setBusy(false);
              }
            }}
            className="aura-btn-primary w-full"
          >
            <ShieldCheck size={18} aria-hidden="true" />
            <span>{t('consent.confirmCta')}</span>
          </button>
        </section>
      </main>
    );
  }

  // Step 1: Authentication Screen
  return (
    <main
      className="flex min-h-[100dvh] items-center justify-center p-4"
      style={{
        background: 'linear-gradient(180deg, #0A5E4E 0%, #093B33 100%)',
      }}
    >
      <section
        aria-labelledby="auth-heading"
        className="w-full max-w-md rounded-xl border p-6 shadow-lg"
        style={{
          backgroundColor: 'var(--bg-surface)',
          color: 'var(--text-primary)',
          borderColor: 'rgba(216, 192, 138, 0.45)',
        }}
      >
        <div className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src="/favicon.svg" alt="BARFiq" className="h-11 w-11 rounded-lg" />
            <div>
              <h1 id="auth-heading" className="m-0 text-2xl font-bold">
                {t('auth.title')}
              </h1>
              <p className="m-0 text-xs" style={{ color: 'var(--text-muted)' }}>
                {t('app.freeBadge')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setLocale(locale === 'cs' ? 'en' : 'cs')}
            className="aura-btn-secondary text-xs"
          >
            <Globe size={15} aria-hidden="true" />
            <span>{locale.toUpperCase()}</span>
          </button>
        </div>

        <p className="mb-4 text-sm" style={{ color: 'var(--text-secondary)' }}>
          {t('auth.subtitle')}
        </p>

        {!cloudReady && (
          <div
            className="mb-4 rounded-lg border p-3 text-xs"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            {t('auth.localModeNote')}
          </div>
        )}

        <form onSubmit={handleAuthSubmit} className="flex flex-col gap-3.5">
          {mode === 'signup' && (
            <div className="flex flex-col gap-1">
              <label htmlFor="auth-name" className="text-sm font-medium">
                {t('auth.nameLabel')}
              </label>
              <input
                id="auth-name"
                type="text"
                autoComplete="name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="aura-input"
                placeholder="Jana Nováková"
              />
            </div>
          )}

          <div className="flex flex-col gap-1">
            <label htmlFor="auth-email" className="text-sm font-medium">
              {t('auth.emailLabel')}
            </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              spellCheck={false}
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="aura-input"
              placeholder="jana@example.cz"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="auth-password" className="text-sm font-medium">
              {t('auth.passwordLabel')}
            </label>
            <div className="relative">
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                required={cloudReady}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="aura-input pr-11"
                placeholder="••••••••"
              />
              <button
                type="button"
                aria-label={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-1.5 top-1/2 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent"
                style={{ color: 'var(--text-muted)' }}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          {error && (
            <p className="m-0 text-sm font-medium" style={{ color: 'var(--text-danger)' }} role="alert">
              {error}
            </p>
          )}
          {message && (
            <p className="m-0 text-sm font-medium" style={{ color: 'var(--text-accent)' }} role="status">
              {message}
            </p>
          )}

          <button type="submit" disabled={busy} className="aura-btn-primary w-full">
            {mode === 'signin' ? t('auth.signIn') : t('auth.signUp')}
          </button>
        </form>

        <div className="mt-3 flex flex-col gap-2">
          <button type="button" onClick={() => void handleGoogleSignIn()} className="aura-btn-secondary w-full">
            {t('auth.googleCta')}
          </button>

          {!cloudReady && (
            <button
              type="button"
              onClick={() => void signInLocal('majitel@barfiq.cz', 'Majitel domácnosti', true)}
              className="aura-btn-secondary w-full text-sm"
            >
              {t('auth.quickDemo')}
            </button>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs">
          <button
            type="button"
            onClick={() => setMode((m) => (m === 'signin' ? 'signup' : 'signin'))}
            className="cursor-pointer border-0 bg-transparent p-1 underline"
            style={{ color: 'var(--text-secondary)' }}
          >
            {mode === 'signin' ? t('auth.switchToSignUp') : t('auth.switchToSignIn')}
          </button>
          <button
            type="button"
            onClick={() => void handlePasswordReset()}
            className="cursor-pointer border-0 bg-transparent p-1 underline"
            style={{ color: 'var(--text-muted)' }}
          >
            {t('auth.resetPassword')}
          </button>
        </div>
      </section>
    </main>
  );
}
