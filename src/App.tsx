// We route authenticated, legally consented users into the 5-tab BARFiq AURA shell with lazy-loaded tab chunks.
import { Suspense, lazy } from 'react';
import { useTranslation } from 'react-i18next';
import { AppShell } from './components/layout/AppShell';
import { AppProvider, useAppContext } from './context/AppContext';
import { AuthAndConsentGate } from './features/auth/AuthAndConsentGate';
import type { BarfiqDatabase } from './db/barfiqDb';

const DiaryView = lazy(() =>
  import('./features/diary/DiaryView').then((m) => ({ default: m.DiaryView })),
);
const PlannerView = lazy(() =>
  import('./features/planner/PlannerView').then((m) => ({ default: m.PlannerView })),
);
const StockAndRecipesView = lazy(() =>
  import('./features/stock/StockAndRecipesView').then((m) => ({ default: m.StockAndRecipesView })),
);
const DogsAndHealthView = lazy(() =>
  import('./features/dogs/DogsAndHealthView').then((m) => ({ default: m.DogsAndHealthView })),
);
const CatalogAndHouseholdView = lazy(() =>
  import('./features/catalog/CatalogAndHouseholdView').then((m) => ({
    default: m.CatalogAndHouseholdView,
  })),
);

function BarfiqRouter() {
  const { t } = useTranslation();
  const { isReady, startupError, currentUser, hasConsent, activeTab } = useAppContext();

  if (!isReady) {
    return (
      <main className="flex min-h-[100dvh] items-center justify-center p-6 text-sm">
        {t('app.loading')}
      </main>
    );
  }

  if (startupError) {
    return (
      <main className="flex min-h-[100dvh] items-center justify-center p-6">
        <div role="alert" className="aura-card max-w-md space-y-2 p-5 text-sm">
          <p className="font-semibold">{t('app.startupError')}</p>
          <p className="text-xs opacity-80">{startupError}</p>
        </div>
      </main>
    );
  }

  // Unbypassable auth + legal consent gate (DoD #1)
  if (!currentUser || !hasConsent) {
    return <AuthAndConsentGate />;
  }

  return (
    <AppShell>
      <Suspense
        fallback={
          <div className="py-10 text-center text-sm opacity-75">{t('app.loading')}</div>
        }
      >
        {activeTab === 'diary' && <DiaryView />}
        {activeTab === 'planner' && <PlannerView />}
        {activeTab === 'stock' && <StockAndRecipesView />}
        {activeTab === 'dogs' && <DogsAndHealthView />}
        {activeTab === 'catalog' && <CatalogAndHouseholdView />}
      </Suspense>
    </AppShell>
  );
}

export function App({ database }: { database?: BarfiqDatabase }) {
  return (
    <AppProvider database={database}>
      <BarfiqRouter />
    </AppProvider>
  );
}

export default App;
