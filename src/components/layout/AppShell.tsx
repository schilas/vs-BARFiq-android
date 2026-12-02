// We wrap BARFiq in an accessible AURA navigation frame with exactly 5 top-level destinations (Hick's Law).
import React from 'react';
import {
  BookOpen,
  CalendarDays,
  Dog as DogIcon,
  Globe,
  Moon,
  Package,
  RefreshCw,
  Sun,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAppContext, type AppTabId } from '../../context/AppContext';

export function AppShell({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  const {
    activeTab,
    setActiveTab,
    dogs,
    activeDog,
    setActiveDogId,
    effectiveTheme,
    toggleTheme,
    locale,
    setLocale,
    isOnline,
    pendingSyncCount,
    triggerSyncNow,
  } = useAppContext();

  const navItems: Array<{ id: AppTabId; label: string; Icon: typeof BookOpen }> = [
    { id: 'diary', label: t('nav.diary'), Icon: BookOpen },
    { id: 'planner', label: t('nav.planner'), Icon: CalendarDays },
    { id: 'stock', label: t('nav.stock'), Icon: Package },
    { id: 'dogs', label: t('nav.dogs'), Icon: DogIcon },
    { id: 'catalog', label: t('nav.catalog'), Icon: Users },
  ];

  return (
    <div className="flex min-h-[100dvh] flex-col">
      {/* Top Brand Header in AURA Phthalo Green / Deep Onyx */}
      <header
        className="sticky top-0 z-30 border-b"
        style={{
          backgroundColor: 'var(--bg-nav)',
          color: 'var(--text-on-brand)',
          borderColor: 'rgba(216, 192, 138, 0.28)',
        }}
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2.5">
          <div className="flex items-center gap-3">
            <img src="/favicon.svg" alt="BARFiq" className="h-9 w-9 rounded-lg" />
            <div>
              <div className="font-display text-lg font-bold leading-tight tracking-tight">
                {t('app.name')}
              </div>
              <div className="text-xs opacity-85">{t('app.freeBadge')}</div>
            </div>
          </div>

          {/* Desktop 5-item primary navigation */}
          <nav aria-label="Hlavní navigace" className="hidden items-center gap-1 md:flex">
            {navItems.map(({ id, label, Icon }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  aria-current={isActive ? 'page' : undefined}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors"
                  style={{
                    color: isActive ? '#D8C08A' : 'rgba(240, 237, 228, 0.8)',
                    backgroundColor: isActive ? 'rgba(216, 192, 138, 0.14)' : 'transparent',
                  }}
                >
                  <Icon size={17} strokeWidth={1.9} aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          {/* Active Dog Switcher + Sync + Theme + Language */}
          <div className="flex flex-wrap items-center gap-2">
            {dogs.length > 0 && (
              <select
                aria-label={t('app.activeDog')}
                value={activeDog?.id ?? ''}
                onChange={(e) => setActiveDogId(e.target.value)}
                className="min-h-[44px] rounded-lg border px-2.5 text-sm font-medium"
                style={{
                  backgroundColor: '#093B33',
                  color: '#F0EDE4',
                  borderColor: 'rgba(216, 192, 138, 0.45)',
                }}
              >
                {dogs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.currentWeightKg} kg)
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => void triggerSyncNow()}
              title={
                pendingSyncCount > 0
                  ? t('app.syncPending', { count: pendingSyncCount })
                  : t('app.syncComplete')
              }
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium"
              style={{
                borderColor: 'rgba(240, 237, 228, 0.25)',
                color: '#F0EDE4',
                backgroundColor: 'transparent',
              }}
            >
              {isOnline ? <Wifi size={15} aria-hidden="true" /> : <WifiOff size={15} aria-hidden="true" />}
              <span className="tabular-nums">
                {pendingSyncCount > 0 ? pendingSyncCount : t('app.syncComplete')}
              </span>
              <RefreshCw size={13} aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => setLocale(locale === 'cs' ? 'en' : 'cs')}
              aria-label={t('app.language')}
              className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-1 rounded-lg border px-2 text-xs font-semibold"
              style={{
                borderColor: 'rgba(240, 237, 228, 0.25)',
                color: '#D8C08A',
                backgroundColor: 'transparent',
              }}
            >
              <Globe size={15} aria-hidden="true" />
              <span>{locale.toUpperCase()}</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={effectiveTheme === 'dark' ? t('app.lightTheme') : t('app.darkTheme')}
              className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-lg border"
              style={{
                borderColor: 'rgba(240, 237, 228, 0.25)',
                color: '#F0EDE4',
                backgroundColor: 'transparent',
              }}
            >
              {effectiveTheme === 'dark' ? (
                <Sun size={17} aria-hidden="true" />
              ) : (
                <Moon size={17} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-5 md:pb-10">
        {children}
      </main>

      {/* Mobile / Android Bottom Navigation (Strictly 5 items, icon + label, >=48px targets) */}
      <nav
        aria-label="Mobilní navigace"
        className="fixed bottom-0 left-0 right-0 z-30 border-t md:hidden"
        style={{
          backgroundColor: 'var(--bg-nav)',
          borderColor: 'rgba(216, 192, 138, 0.28)',
          paddingBottom: 'env(safe-area-inset-bottom)',
        }}
      >
        <div className="grid grid-cols-5">
          {navItems.map(({ id, label, Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                aria-current={isActive ? 'page' : undefined}
                className="flex min-h-[54px] cursor-pointer flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] font-medium"
                style={{
                  color: isActive ? '#D8C08A' : 'rgba(240, 237, 228, 0.72)',
                  backgroundColor: 'transparent',
                }}
              >
                <Icon size={19} strokeWidth={2} aria-hidden="true" />
                <span className="truncate max-w-full">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
