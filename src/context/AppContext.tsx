// We hold the active user, legal consent state, selected household, selected dog, theme, and sync status in one shared context.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useTranslation } from 'react-i18next';
import { barfiqDb, type BarfiqDatabase } from '../db/barfiqDb';
import { BarfiqRepository } from '../db/repositories';
import { flushSyncQueue, pruneHistoricalLocalCache } from '../db/syncEngine';
import { getSupabaseClient } from '../lib/supabaseClient';
import type {
  AppUser,
  Dog,
  Household,
  HouseholdRole,
  LocaleCode,
  ThemeMode,
} from '../types/domain';

export type AppTabId = 'diary' | 'planner' | 'stock' | 'dogs' | 'catalog';

interface AppContextValue {
  db: BarfiqDatabase;
  repo: BarfiqRepository;
  isReady: boolean;
  startupError: string | null;
  currentUser: AppUser | null;
  hasConsent: boolean;
  activeTab: AppTabId;
  setActiveTab: (tab: AppTabId) => void;
  households: Array<{ household: Household; role: HouseholdRole }>;
  activeHouseholdId: string | null;
  activeHouseholdRole: HouseholdRole | null;
  setActiveHouseholdId: (id: string) => void;
  dogs: Dog[];
  activeDog: Dog | null;
  setActiveDogId: (id: string) => void;
  theme: ThemeMode;
  effectiveTheme: 'light' | 'dark';
  toggleTheme: () => void;
  locale: LocaleCode;
  setLocale: (lang: LocaleCode) => void;
  isOnline: boolean;
  pendingSyncCount: number;
  signInLocal: (email: string, displayName: string, isAdmin?: boolean) => Promise<void>;
  signInExternal: (user: {
    id: string;
    email: string;
    displayName: string;
    isSystemAdmin?: boolean;
    createdAt?: string;
  }) => Promise<void>;
  signOut: () => Promise<void>;
  acceptConsentNow: () => Promise<void>;
  triggerSyncNow: () => Promise<{ syncedCount: number; failedCount: number }>;
  refreshHouseholds: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

const USER_STORAGE_KEY = 'barfiq_active_user_id_v1';
const THEME_STORAGE_KEY = 'barfiq_theme_v1';
const EMPTY_DOGS: Dog[] = [];

export function AppProvider({
  children,
  database = barfiqDb,
}: {
  children: React.ReactNode;
  database?: BarfiqDatabase;
}) {
  const { i18n } = useTranslation();
  const repo = useMemo(() => new BarfiqRepository(database), [database]);

  const [isReady, setIsReady] = useState(false);
  const [startupError, setStartupError] = useState<string | null>(null);
  const [activeUserId, setActiveUserId] = useState<string | null>(() => {
    try {
      return globalThis.localStorage?.getItem(USER_STORAGE_KEY) ?? null;
    } catch {
      return null;
    }
  });
  const [activeTab, setActiveTab] = useState<AppTabId>('diary');
  const [activeHouseholdId, setActiveHouseholdId] = useState<string | null>(null);
  const [activeDogId, setActiveDogId] = useState<string | null>(null);
  const [households, setHouseholds] = useState<
    Array<{ household: Household; role: HouseholdRole }>
  >([]);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = globalThis.localStorage?.getItem(THEME_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark' || saved === 'system') {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'light';
  });

  const effectiveTheme: 'light' | 'dark' = useMemo(() => {
    if (theme !== 'system') {
      return theme;
    }
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', effectiveTheme);
    try {
      globalThis.localStorage?.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }
  }, [effectiveTheme, theme]);

  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      void flushSyncQueue(database);
    };
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [database]);

  // Seed reference data and trim >90-day synced cache once on startup, surfacing any vault error instead of freezing.
  useEffect(() => {
    let mounted = true;
    void (async () => {
      try {
        await repo.ensureReferenceDataSeeded();
        await pruneHistoricalLocalCache(database);
      } catch (err) {
        if (mounted) {
          setStartupError(err instanceof Error ? err.message : 'Startup error');
        }
      } finally {
        if (mounted) {
          setIsReady(true);
        }
      }
    })();
    return () => {
      mounted = false;
    };
  }, [database, repo]);

  const currentUser =
    useLiveQuery(
      async () => (activeUserId ? await database.users.get(activeUserId) : undefined),
      [database, activeUserId],
    ) ?? null;

  const hasConsent =
    useLiveQuery(
      () => (activeUserId ? repo.hasAcceptedCurrentConsent(activeUserId) : Promise.resolve(false)),
      [repo, activeUserId],
    ) ?? false;

  const pendingSyncCount =
    useLiveQuery(() => database.syncQueue.count(), [database]) ?? 0;

  // We accept an explicit user ID so sign-in helpers stay stable and the Supabase auth listener mounts only once (PERF-3).
  const refreshHouseholdsForUser = useCallback(
    async (userId: string | null) => {
      if (!userId) {
        setHouseholds([]);
        setActiveHouseholdId(null);
        return;
      }
      const list = await repo.getUserHouseholds(userId);
      setHouseholds(list);
      setActiveHouseholdId((prev) => {
        if (prev && list.some((h) => h.household.id === prev)) {
          return prev;
        }
        return list[0]?.household.id ?? null;
      });
    },
    [repo],
  );

  const refreshHouseholds = useCallback(
    () => refreshHouseholdsForUser(activeUserId),
    [refreshHouseholdsForUser, activeUserId],
  );

  useEffect(() => {
    void refreshHouseholdsForUser(activeUserId);
  }, [refreshHouseholdsForUser, activeUserId, hasConsent]);

  const dogs =
    useLiveQuery(
      () =>
        activeHouseholdId
          ? database.dogs
              .where('householdId')
              .equals(activeHouseholdId)
              .filter((d) => d.isActive)
              .toArray()
          : Promise.resolve(EMPTY_DOGS),
      [database, activeHouseholdId],
    ) ?? EMPTY_DOGS;

  useEffect(() => {
    if (dogs.length === 0) {
      setActiveDogId(null);
    } else if (!activeDogId || !dogs.some((d) => d.id === activeDogId)) {
      setActiveDogId(dogs[0].id);
    }
  }, [dogs, activeDogId]);

  const activeDog = useMemo(
    () => dogs.find((d) => d.id === activeDogId) ?? dogs[0] ?? null,
    [dogs, activeDogId],
  );

  const activeHouseholdRole = useMemo(
    () => households.find((h) => h.household.id === activeHouseholdId)?.role ?? null,
    [households, activeHouseholdId],
  );

  const signInLocal = useCallback(
    async (email: string, displayName: string, isAdmin: boolean = false) => {
      const user = await repo.registerLocalUser(email, displayName, isAdmin);
      setActiveUserId(user.id);
      try {
        globalThis.localStorage?.setItem(USER_STORAGE_KEY, user.id);
      } catch {
        // ignore
      }
      const existing = await repo.getUserHouseholds(user.id);
      if (existing.length === 0) {
        await repo.createHousehold(user, `Domácnost (${user.displayName})`);
      }
      await refreshHouseholdsForUser(user.id);
    },
    [repo, refreshHouseholdsForUser],
  );

  // We keep the real Supabase cloud user ID in our local vault so Row-Level Security and sync match the exact cloud account.
  // Source: https://supabase.com/docs/reference/javascript/auth-getsession
  const signInExternal = useCallback(
    async (input: {
      id: string;
      email: string;
      displayName: string;
      isSystemAdmin?: boolean;
      createdAt?: string;
    }) => {
      const user = await repo.upsertExternalUser({
        id: input.id,
        email: input.email,
        displayName: input.displayName,
        isSystemAdmin: Boolean(input.isSystemAdmin),
        authMode: 'supabase',
        createdAt: input.createdAt ?? new Date().toISOString(),
      });
      setActiveUserId(user.id);
      try {
        globalThis.localStorage?.setItem(USER_STORAGE_KEY, user.id);
      } catch {
        // ignore
      }
      const existing = await repo.getUserHouseholds(user.id);
      if (existing.length === 0) {
        await repo.createHousehold(user, `Domácnost (${user.displayName})`);
      }
      await refreshHouseholdsForUser(user.id);
    },
    [repo, refreshHouseholdsForUser],
  );

  // We listen for active Supabase sessions (including OAuth returns) so cloud accounts hydrate directly under their real UUID.
  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) {
      return;
    }

    let cancelled = false;
    const hydrateFromSessionUser = async (sessionUser: {
      id: string;
      email?: string | null;
      created_at?: string;
      user_metadata?: Record<string, unknown> | null;
    }) => {
      if (cancelled || !sessionUser.id) return;
      const email = sessionUser.email ?? '';
      const metaName =
        (typeof sessionUser.user_metadata?.display_name === 'string' &&
          sessionUser.user_metadata.display_name) ||
        (typeof sessionUser.user_metadata?.full_name === 'string' &&
          sessionUser.user_metadata.full_name) ||
        email.split('@')[0] ||
        'BARFiq';
      await signInExternal({
        id: sessionUser.id,
        email,
        displayName: metaName,
        createdAt: sessionUser.created_at,
      });
    };

    void client.auth.getSession().then(({ data }) => {
      if (data.session?.user) {
        void hydrateFromSessionUser(data.session.user);
      }
    });

    const { data: listener } = client.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        void hydrateFromSessionUser(session.user);
      }
    });

    return () => {
      cancelled = true;
      listener.subscription.unsubscribe();
    };
  }, [signInExternal]);

  const signOut = useCallback(async () => {
    const client = getSupabaseClient();
    if (client) {
      await client.auth.signOut();
    }
    setActiveUserId(null);
    setActiveHouseholdId(null);
    setActiveDogId(null);
    try {
      globalThis.localStorage?.removeItem(USER_STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  const acceptConsentNow = useCallback(async () => {
    if (!activeUserId) {
      return;
    }
    const lang: LocaleCode = i18n.language === 'en' ? 'en' : 'cs';
    await repo.acceptLegalConsent(activeUserId, lang);
    const list = await repo.getUserHouseholds(activeUserId);
    if (list.length === 0 && currentUser) {
      await repo.createHousehold(currentUser, `Domácnost (${currentUser.displayName})`);
    }
    await refreshHouseholds();
  }, [activeUserId, currentUser, i18n.language, refreshHouseholds, repo]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const locale: LocaleCode = i18n.language === 'en' ? 'en' : 'cs';

  const setLocale = useCallback(
    (lang: LocaleCode) => {
      void i18n.changeLanguage(lang);
      document.documentElement.lang = lang;
      try {
        globalThis.localStorage?.setItem('barfiq_lang', lang);
      } catch {
        // ignore
      }
    },
    [i18n],
  );

  const triggerSyncNow = useCallback(async () => {
    const res = await flushSyncQueue(database);
    return { syncedCount: res.syncedCount, failedCount: res.failedCount };
  }, [database]);

  const value: AppContextValue = useMemo(
    () => ({
      db: database,
      repo,
      isReady,
      startupError,
      currentUser,
      hasConsent,
      activeTab,
      setActiveTab,
      households,
      activeHouseholdId,
      activeHouseholdRole,
      setActiveHouseholdId,
      dogs,
      activeDog,
      setActiveDogId,
      theme,
      effectiveTheme,
      toggleTheme,
      locale,
      setLocale,
      isOnline,
      pendingSyncCount,
      signInLocal,
      signInExternal,
      signOut,
      acceptConsentNow,
      triggerSyncNow,
      refreshHouseholds,
    }),
    [
      database,
      repo,
      isReady,
      startupError,
      currentUser,
      hasConsent,
      activeTab,
      households,
      activeHouseholdId,
      activeHouseholdRole,
      dogs,
      activeDog,
      theme,
      effectiveTheme,
      toggleTheme,
      locale,
      setLocale,
      isOnline,
      pendingSyncCount,
      signInLocal,
      signInExternal,
      signOut,
      acceptConsentNow,
      triggerSyncNow,
      refreshHouseholds,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useAppContext must be used inside AppProvider');
  }
  return ctx;
}
