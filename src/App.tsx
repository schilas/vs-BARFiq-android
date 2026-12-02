// We route authenticated, legally consented users into the 5-tab BARFiq AURA shell.
import { AppShell } from './components/layout/AppShell';
import { AppProvider, useAppContext } from './context/AppContext';
import { AuthAndConsentGate } from './features/auth/AuthAndConsentGate';
import { CatalogAndHouseholdView } from './features/catalog/CatalogAndHouseholdView';
import { DiaryView } from './features/diary/DiaryView';
import { DogsAndHealthView } from './features/dogs/DogsAndHealthView';
import { PlannerView } from './features/planner/PlannerView';
import { StockAndRecipesView } from './features/stock/StockAndRecipesView';
import type { BarfiqDatabase } from './db/barfiqDb';

function BarfiqRouter() {
  const { isReady, currentUser, hasConsent, activeTab } = useAppContext();

  if (!isReady) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center p-6 text-sm">
        Načítám BARFiq...
      </div>
    );
  }

  // Unbypassable auth + legal consent gate (DoD #1)
  if (!currentUser || !hasConsent) {
    return <AuthAndConsentGate />;
  }

  return (
    <AppShell>
      {activeTab === 'diary' && <DiaryView />}
      {activeTab === 'planner' && <PlannerView />}
      {activeTab === 'stock' && <StockAndRecipesView />}
      {activeTab === 'dogs' && <DogsAndHealthView />}
      {activeTab === 'catalog' && <CatalogAndHouseholdView />}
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
