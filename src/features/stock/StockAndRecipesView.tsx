// We track Freezer, Fridge, and Pantry packs by soonest expiry (FEFO) and build versioned freezer batches.
import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { AlertTriangle, ChefHat, MinusCircle, PackagePlus, Snowflake, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { SearchableSelect } from '../../components/ui/SearchableSelect';
import { useAppContext } from '../../context/AppContext';
import { calculateDogNutritionalNeeds } from '../../domain/dogNeeds';
import { computeAvailableStockGrams } from '../../domain/ilpSolver';
import { evaluateStockAlerts, sortLotsFefo } from '../../domain/recipeBatching';
import { StockAdjustmentInputSchema } from '../../validation/schemas';
import type { RecipeLine, StockLot, StorageLocationType } from '../../types/domain';

export function StockAndRecipesView() {
  const { t } = useTranslation();
  const { db, repo, currentUser, activeHouseholdId, activeHouseholdRole, dogs, locale } = useAppContext();

  const [locationFilter, setLocationFilter] = useState<'ALL' | StorageLocationType>('ALL');
  const [stockSourceKey, setStockSourceKey] = useState('INGREDIENT:ing-beef-chuck');
  const [stockLocType, setStockLocType] = useState<StorageLocationType>('FREEZER');
  const [stockGrams, setStockGrams] = useState('1000');
  const [stockPortions, setStockPortions] = useState('4');
  const [stockBatchCode, setStockBatchCode] = useState('S-01');
  const [stockExpires, setStockExpires] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().slice(0, 10);
  });

  // Recipe & Freezer Batch state
  const [recipeName, setRecipeName] = useState('');
  const [recipeDesc, setRecipeDesc] = useState('');
  const [recipeLines, setRecipeLines] = useState<RecipeLine[]>([
    { id: 'rl-init-1', refKind: 'INGREDIENT', refId: 'ing-beef-chuck', grams: 1400 },
    { id: 'rl-init-2', refKind: 'INGREDIENT', refId: 'ing-lamb-ribs', grams: 240 },
    { id: 'rl-init-3', refKind: 'INGREDIENT', refId: 'ing-beef-liver', grams: 100 },
    { id: 'rl-init-4', refKind: 'INGREDIENT', refId: 'ing-blueberries', grams: 60 },
  ]);
  const [lineIngId, setLineIngId] = useState('ing-beef-kidney');
  const [lineGrams, setLineGrams] = useState('100');
  const [batchRecipeId, setBatchRecipeId] = useState('');
  const [batchYieldGrams, setBatchYieldGrams] = useState('1750');
  const [batchPortions, setBatchPortions] = useState('5');
  const [batchFeedback, setBatchFeedback] = useState<string | null>(null);
  const [batchError, setBatchError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editingRecipeId, setEditingRecipeId] = useState('');
  const [deductingLotId, setDeductingLotId] = useState<string | null>(null);
  const [deductAmountInput, setDeductAmountInput] = useState('');
  const [removingLotId, setRemovingLotId] = useState<string | null>(null);
  const [stockActionFeedback, setStockActionFeedback] = useState<string | null>(null);
  const [stockActionError, setStockActionError] = useState<string | null>(null);
  const [stockActionBusy, setStockActionBusy] = useState(false);

  const ingredients = useLiveQuery(() => db.ingredients.toArray(), [db]) ?? [];
  const catalogItems =
    useLiveQuery(
      () => db.catalogItems.filter((c) => !c.mergedIntoCatalogItemId).toArray(),
      [db],
    ) ?? [];
  const locations =
    useLiveQuery(
      async () =>
        activeHouseholdId
          ? await db.storageLocations.where('householdId').equals(activeHouseholdId).toArray()
          : [],
      [db, activeHouseholdId],
    ) ?? [];
  const rawLots =
    useLiveQuery(
      async () =>
        activeHouseholdId
          ? await db.stockLots
              .where('householdId')
              .equals(activeHouseholdId)
              .filter((l) => l.remainingGrams > 0)
              .toArray()
          : [],
      [db, activeHouseholdId],
    ) ?? [];
  const activeReservations =
    useLiveQuery(
      async () =>
        activeHouseholdId
          ? await db.stockReservations
              .where('householdId')
              .equals(activeHouseholdId)
              .filter((r) => r.status === 'ACTIVE')
              .toArray()
          : [],
      [db, activeHouseholdId],
    ) ?? [];
  const householdRecipes =
    useLiveQuery(
      async () =>
        activeHouseholdId
          ? await db.recipes
              .filter((r) => r.householdId === activeHouseholdId || r.isPublicCommunity)
              .toArray()
          : [],
      [db, activeHouseholdId],
    ) ?? [];

  const combinedDailyGrams = useMemo(
    () => dogs.reduce((sum, dog) => sum + calculateDogNutritionalNeeds(dog).dailyFoodGrams, 0),
    [dogs],
  );

  const alerts = useMemo(
    () => evaluateStockAlerts(rawLots, combinedDailyGrams),
    [rawLots, combinedDailyGrams],
  );

  const sortedFilteredLots = useMemo(() => {
    const sorted = sortLotsFefo(rawLots);
    return locationFilter === 'ALL'
      ? sorted
      : sorted.filter((l) => l.locationType === locationFilter);
  }, [rawLots, locationFilter]);

  const stockSourceOptions = useMemo(
    () => [
      ...ingredients.map((i) => ({
        id: `INGREDIENT:${i.id}`,
        label: locale === 'cs' ? i.nameCs : i.nameEn,
        sublabel: 'BARF',
      })),
      ...catalogItems.map((c) => ({
        id: `CATALOG_ITEM:${c.id}`,
        label: `${c.brand} - ${locale === 'cs' ? c.nameCs : c.nameEn}`,
        sublabel: c.itemType,
      })),
    ],
    [ingredients, catalogItems, locale],
  );

  if (!activeHouseholdId || !currentUser) {
    return null;
  }

  const canWriteStock =
    activeHouseholdRole === 'OWNER' ||
    activeHouseholdRole === 'ADMIN' ||
    activeHouseholdRole === 'MEMBER';

  const getLotReservationStats = (lotId: string) => {
    const locks = activeReservations.filter((r) => r.stockLotId === lotId);
    const reservedGrams = Math.round(locks.reduce((sum, r) => sum + r.reservedGrams, 0) * 10) / 10;
    const mealCount = new Set(locks.map((r) => r.plannedMealId ?? r.id)).size;
    return { reservedGrams, mealCount };
  };

  const handleConfirmDeduct = async (lot: StockLot) => {
    if (stockActionBusy) return;
    const parsedNum = Number(deductAmountInput);
    const parsed = StockAdjustmentInputSchema.safeParse({
      stockLotId: lot.id,
      deductGrams: parsedNum,
    });
    if (!parsed.success) {
      setStockActionError(t('stock.deductInvalidError'));
      return;
    }
    if (parsed.data.deductGrams > lot.remainingGrams) {
      setStockActionError(t('stock.deductExceedsMaxError', { max: lot.remainingGrams }));
      return;
    }

    setStockActionBusy(true);
    setStockActionError(null);
    try {
      const res = await repo.adjustStockLotGrams(currentUser.id, {
        householdId: activeHouseholdId,
        stockLotId: lot.id,
        deductGrams: parsed.data.deductGrams,
      });
      setDeductingLotId(null);
      setDeductAmountInput('');
      setStockActionFeedback(
        t('stock.deductSavedFeedback', {
          label: lot.label,
          grams: parsed.data.deductGrams,
          remaining: res.lot.remainingGrams,
        }),
      );
    } catch (err) {
      setStockActionError(err instanceof Error ? err.message : t('stock.deductInvalidError'));
    } finally {
      setStockActionBusy(false);
    }
  };

  const handleConfirmRemoveLot = async (lot: StockLot) => {
    if (stockActionBusy) return;
    setStockActionBusy(true);
    setStockActionError(null);
    try {
      await repo.removeStockLot(currentUser.id, {
        householdId: activeHouseholdId,
        stockLotId: lot.id,
      });
      setRemovingLotId(null);
      setStockActionFeedback(t('stock.removeLotSavedFeedback', { label: lot.label }));
    } catch (err) {
      setStockActionError(err instanceof Error ? err.message : t('stock.deductInvalidError'));
    } finally {
      setStockActionBusy(false);
    }
  };

  const handleAddStock = async (e: React.FormEvent) => {
    e.preventDefault();
    const loc = locations.find((l) => l.locationType === stockLocType) ?? locations[0];
    if (!loc) return;

    const [kind, refId] = stockSourceKey.split(':');
    let label: string | null = null;
    const refKind: 'INGREDIENT' | 'CATALOG_ITEM' =
      kind === 'CATALOG_ITEM' ? 'CATALOG_ITEM' : 'INGREDIENT';

    if (refKind === 'CATALOG_ITEM') {
      const item = catalogItems.find((c) => c.id === refId);
      if (!item) return;
      label = `${item.brand} - ${locale === 'cs' ? item.nameCs : item.nameEn}`;
    } else {
      const ing = ingredients.find((i) => i.id === refId);
      if (!ing) return;
      label = locale === 'cs' ? ing.nameCs : ing.nameEn;
    }

    await repo.addStockLot(currentUser.id, {
      householdId: activeHouseholdId,
      storageLocationId: loc.id,
      locationType: loc.locationType,
      refKind,
      refId,
      label,
      batchCode: stockBatchCode.trim() || 'S-01',
      initialGrams: Math.max(1, Number(stockGrams) || 500),
      initialPortions: Math.max(1, Number(stockPortions) || 1),
      preparedAt: new Date().toISOString(),
      expiresAt: `${stockExpires}T23:59:59Z`,
    });
  };

  const handleSaveRecipe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipeName.trim() || recipeLines.length === 0) return;
    const rawSum = recipeLines.reduce((sum, l) => sum + l.grams, 0);
    const created = await repo.createRecipe(currentUser.id, {
      householdId: activeHouseholdId,
      name: recipeName,
      description: recipeDesc,
      lines: recipeLines,
      yieldGrams: rawSum,
      defaultPortions: Math.max(1, Number(batchPortions) || 4),
    });
    setBatchRecipeId(created.recipe.id);
    setBatchYieldGrams(String(rawSum));
    setRecipeName('');
    setRecipeDesc('');
    setBatchFeedback(t('stock.recipeSavedFeedback', { name: created.recipe.name }));
  };

  // We publish a brand-new recipe version (v+1) instead of overwriting the original so historical logs keep exact records.
  const handleSaveNewRecipeVersion = async () => {
    if (!editingRecipeId || recipeLines.length === 0) return;
    const rawSum = recipeLines.reduce((sum, l) => sum + l.grams, 0);
    const nextVer = await repo.updateRecipeLines(
      currentUser.id,
      editingRecipeId,
      recipeLines,
      rawSum,
      Math.max(1, Number(batchPortions) || 4),
      recipeDesc || 'Aktualizovaná verze receptu',
    );
    setBatchRecipeId(editingRecipeId);
    setBatchYieldGrams(String(rawSum));
    setBatchFeedback(t('stock.recipeNewVersionFeedback', { version: nextVer.versionNumber }));
  };

  const handleProduceBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const selectedId = batchRecipeId || householdRecipes[0]?.id;
    const loc = locations.find((l) => l.locationType === 'FREEZER') ?? locations[0];
    if (!selectedId || !loc) return;

    setBusy(true);
    setBatchError(null);
    try {
      const produced = await repo.produceRecipeBatch(currentUser.id, {
        householdId: activeHouseholdId,
        recipeId: selectedId,
        storageLocationId: loc.id,
        locationType: loc.locationType,
        actualYieldGrams: Math.max(1, Number(batchYieldGrams) || 1000),
        portionCount: Math.max(1, Number(batchPortions) || 4),
        batchCode: `D-${new Date().toISOString().slice(5, 10)}`,
        preparedAt: new Date().toISOString(),
        expiresAt: `${stockExpires}T23:59:59Z`,
      });
      setBatchFeedback(
        t('stock.batchSavedFeedback', {
          portions: produced.lot.initialPortions,
          grams: produced.gramsPerPortion,
        }),
      );
    } catch (err) {
      setBatchError(err instanceof Error ? err.message : 'Nepodařilo se uložit dávku.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Expiry & Low Stock Notification Banners */}
      {(alerts.expiringSoonLots.length > 0 || alerts.isLowStock) && (
        <div className="space-y-2">
          {alerts.expiringSoonLots.length > 0 && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-lg p-3 text-sm font-medium"
              style={{
                backgroundColor: 'var(--safety-verify-bg)',
                color: 'var(--safety-verify-fg)',
              }}
            >
              <AlertTriangle size={17} aria-hidden="true" />
              <span>{t('stock.expiringAlert', { count: alerts.expiringSoonLots.length })}</span>
            </div>
          )}
          {alerts.isLowStock && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-lg border p-3 text-sm font-medium"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--safety-verify-bg)',
              }}
            >
              <Snowflake size={17} aria-hidden="true" />
              <span>{t('stock.lowStockAlert', { days: alerts.daysOfStockRemaining })}</span>
            </div>
          )}
        </div>
      )}

      {/* Stock Overview + Quick Stock Entry */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <section className="aura-card p-5 lg:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h1 className="m-0 text-2xl font-bold">{t('stock.title')}</h1>
            <div className="flex gap-1.5" role="group" aria-label={t('stock.locationFilterAria')}>
              {(['ALL', 'FREEZER', 'FRIDGE', 'PANTRY'] as const).map((loc) => (
                <button
                  key={loc}
                  type="button"
                  onClick={() => setLocationFilter(loc)}
                  className={locationFilter === loc ? 'aura-btn-primary text-xs' : 'aura-btn-secondary text-xs'}
                >
                  {loc === 'ALL' ? t('stock.allLocations') : t(`stock.${loc}`)}
                </button>
              ))}
            </div>
          </div>

          {stockActionFeedback && (
            <div
              role="status"
              className="mb-3 rounded-lg border px-3 py-2 text-xs font-medium"
              style={{ borderColor: 'var(--aura-phthalo)', backgroundColor: 'var(--bg-elevated)' }}
            >
              {stockActionFeedback}
            </div>
          )}

          {stockActionError && (
            <div
              role="alert"
              className="mb-3 rounded-lg border px-3 py-2 text-xs font-medium"
              style={{ borderColor: 'var(--text-danger)', color: 'var(--text-danger)' }}
            >
              {stockActionError}
            </div>
          )}

          {sortedFilteredLots.length === 0 ? (
            <p className="m-0 text-sm" style={{ color: 'var(--text-muted)' }}>
              {t('stock.noStock')}
            </p>
          ) : (
            <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {sortedFilteredLots.map((lot) => {
                const avail = computeAvailableStockGrams(lot, activeReservations);
                const { reservedGrams, mealCount } = getLotReservationStats(lot.id);
                const isDeducting = deductingLotId === lot.id;
                const isRemoving = removingLotId === lot.id;
                const parsedDeduct = Number(deductAmountInput);
                const previewRemaining =
                  Number.isFinite(parsedDeduct) && parsedDeduct > 0
                    ? Math.max(0, Math.round((lot.remainingGrams - parsedDeduct) * 10) / 10)
                    : lot.remainingGrams;
                const deductImpactsLocks =
                  reservedGrams > 0 && previewRemaining < reservedGrams;

                return (
                  <div key={lot.id} className="space-y-2 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold text-sm">{lot.label}</div>
                        <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                          {t(`stock.${lot.locationType}`)} | {t('stock.batchCodeLabel')}: {lot.batchCode} |{' '}
                          {t('stock.expiresAtLabel')}: {lot.expiresAt.slice(0, 10)}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-display tabular-nums text-base font-bold">
                          {lot.remainingGrams} g
                        </div>
                        <div className="text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                          {lot.remainingPortions} / {lot.initialPortions} {t('stock.portionsUnit')}
                        </div>
                        {reservedGrams > 0 && (
                          <div className="text-xs font-semibold tabular-nums" style={{ color: 'var(--text-accent)' }}>
                            {t('stock.availableVsReserved', { available: avail, reserved: reservedGrams })}
                          </div>
                        )}
                      </div>
                    </div>

                    {canWriteStock && (
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setStockActionError(null);
                            setRemovingLotId(null);
                            if (isDeducting) {
                              setDeductingLotId(null);
                            } else {
                              setDeductingLotId(lot.id);
                              setDeductAmountInput('');
                            }
                          }}
                          className="aura-btn-secondary text-xs"
                        >
                          <MinusCircle size={14} aria-hidden="true" />
                          <span>{t('stock.deductGramsCta')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setStockActionError(null);
                            setDeductingLotId(null);
                            setRemovingLotId(isRemoving ? null : lot.id);
                          }}
                          className="aura-btn-secondary text-xs"
                          style={{ color: 'var(--text-danger)' }}
                        >
                          <Trash2 size={14} aria-hidden="true" />
                          <span>{t('stock.removeLotCta')}</span>
                        </button>
                      </div>
                    )}

                    {isDeducting && canWriteStock && (
                      <div
                        className="space-y-2 rounded-lg border p-3"
                        style={{
                          borderColor: 'var(--border-subtle)',
                          backgroundColor: 'var(--bg-elevated)',
                        }}
                      >
                        <div className="flex flex-wrap items-end gap-2">
                          <div className="min-w-[160px] flex-1">
                            <label htmlFor={`deduct-grams-${lot.id}`} className="text-xs font-medium">
                              {t('stock.deductGramsLabel')}
                            </label>
                            <input
                              id={`deduct-grams-${lot.id}`}
                              type="number"
                              min={1}
                              max={lot.remainingGrams}
                              step="any"
                              value={deductAmountInput}
                              onChange={(e) => {
                                setDeductAmountInput(e.target.value);
                                setStockActionError(null);
                              }}
                              className="aura-input mt-1 text-xs tabular-nums"
                            />
                          </div>
                          <button
                            type="button"
                            disabled={stockActionBusy}
                            onClick={() => void handleConfirmDeduct(lot)}
                            className="aura-btn-primary text-xs"
                          >
                            {t('stock.confirmDeductCta')}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeductingLotId(null);
                              setDeductAmountInput('');
                              setStockActionError(null);
                            }}
                            className="aura-btn-secondary text-xs"
                          >
                            {t('app.cancel')}
                          </button>
                        </div>
                        <p className="m-0 text-xs tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                          {t('stock.newRemainingPreview', { remaining: previewRemaining })}
                        </p>
                        {deductImpactsLocks && (
                          <div
                            role="alert"
                            className="flex items-start gap-2 rounded-md border p-2 text-xs font-medium"
                            style={{
                              borderColor: 'var(--safety-verify-bg)',
                              backgroundColor: 'var(--bg-surface)',
                            }}
                          >
                            <AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
                            <span>
                              {t('stock.reservationWarning', {
                                reserved: reservedGrams,
                                meals: mealCount,
                              })}
                            </span>
                          </div>
                        )}
                      </div>
                    )}

                    {isRemoving && canWriteStock && (
                      <div
                        className="space-y-2 rounded-lg border p-3"
                        style={{
                          borderColor: 'var(--text-danger)',
                          backgroundColor: 'var(--bg-elevated)',
                        }}
                      >
                        <p className="m-0 text-xs font-semibold">
                          {t('stock.removeLotConfirmPrompt')}
                        </p>
                        {reservedGrams > 0 && (
                          <div
                            role="alert"
                            className="flex items-start gap-2 rounded-md border p-2 text-xs font-medium"
                            style={{
                              borderColor: 'var(--safety-verify-bg)',
                              backgroundColor: 'var(--bg-surface)',
                            }}
                          >
                            <AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
                            <span>
                              {t('stock.reservationWarning', {
                                reserved: reservedGrams,
                                meals: mealCount,
                              })}
                            </span>
                          </div>
                        )}
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={stockActionBusy}
                            onClick={() => void handleConfirmRemoveLot(lot)}
                            className="aura-btn-primary text-xs"
                          >
                            {t('stock.confirmRemoveLotCta')}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRemovingLotId(null);
                              setStockActionError(null);
                            }}
                            className="aura-btn-secondary text-xs"
                          >
                            {t('app.cancel')}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="aura-card p-5">
          <h2 className="m-0 mb-3 text-lg font-bold">{t('stock.addStockTitle')}</h2>
          <form onSubmit={handleAddStock} className="space-y-3">
            <SearchableSelect
              id="stock-ing"
              label={t('stock.sourceLabel')}
              options={stockSourceOptions}
              value={stockSourceKey}
              onChange={setStockSourceKey}
            />

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="stock-loc" className="text-xs font-medium">
                  {t('stock.storageLabel')}
                </label>
                <select
                  id="stock-loc"
                  value={stockLocType}
                  onChange={(e) => setStockLocType(e.target.value as StorageLocationType)}
                  className="aura-input"
                >
                  <option value="FREEZER">{t('stock.FREEZER')}</option>
                  <option value="FRIDGE">{t('stock.FRIDGE')}</option>
                  <option value="PANTRY">{t('stock.PANTRY')}</option>
                </select>
              </div>
              <div>
                <label htmlFor="stock-batch" className="text-xs font-medium">
                  {t('stock.batchCodeLabel')}
                </label>
                <input
                  id="stock-batch"
                  type="text"
                  value={stockBatchCode}
                  onChange={(e) => setStockBatchCode(e.target.value)}
                  className="aura-input"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="stock-grams" className="text-xs font-medium">
                  {t('stock.totalGramsLabel')}
                </label>
                <input
                  id="stock-grams"
                  type="number"
                  min={1}
                  value={stockGrams}
                  onChange={(e) => setStockGrams(e.target.value)}
                  className="aura-input tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="stock-portions" className="text-xs font-medium">
                  {t('stock.portionsLabel')}
                </label>
                <input
                  id="stock-portions"
                  type="number"
                  min={1}
                  value={stockPortions}
                  onChange={(e) => setStockPortions(e.target.value)}
                  className="aura-input tabular-nums"
                />
              </div>
            </div>

            <div>
              <label htmlFor="stock-exp" className="text-xs font-medium">
                {t('stock.expiresAtLabel')}
              </label>
              <input
                id="stock-exp"
                type="date"
                value={stockExpires}
                onChange={(e) => setStockExpires(e.target.value)}
                className="aura-input"
              />
            </div>

            <button type="submit" className="aura-btn-primary w-full">
              <PackagePlus size={17} aria-hidden="true" />
              <span>{t('stock.addStockTitle')}</span>
            </button>
          </form>
        </section>
      </div>

      {/* Recipes & Freezer Batch Production */}
      <section className="aura-card p-5">
        <h2 className="m-0 mb-4 inline-flex items-center gap-2 text-lg font-bold">
          <ChefHat size={19} aria-hidden="true" />
          <span>{t('stock.recipesTitle')}</span>
        </h2>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <form onSubmit={handleSaveRecipe} className="space-y-3">
            <div>
              <label htmlFor="rec-name" className="text-sm font-medium">
                {t('stock.recipeNameLabel')}
              </label>
              <input
                id="rec-name"
                type="text"
                required
                value={recipeName}
                onChange={(e) => setRecipeName(e.target.value)}
                className="aura-input"
                placeholder={t('stock.recipeNamePlaceholder')}
              />
            </div>
            <div>
              <label htmlFor="rec-desc" className="text-sm font-medium">
                {t('stock.recipeDescLabel')}
              </label>
              <input
                id="rec-desc"
                type="text"
                value={recipeDesc}
                onChange={(e) => setRecipeDesc(e.target.value)}
                className="aura-input"
                placeholder={t('stock.recipeDescPlaceholder')}
              />
            </div>

            <div className="rounded-lg border p-3" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="mb-2 flex items-center justify-between gap-2 text-xs font-semibold">
                <span>{t('stock.recipeLinesHeader', { grams: recipeLines.reduce((s, l) => s + l.grams, 0) })}</span>
                {recipeLines.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setRecipeLines([])}
                    className="cursor-pointer border-0 bg-transparent px-1 text-xs underline"
                    style={{ color: 'var(--text-danger)' }}
                  >
                    {t('app.delete')}
                  </button>
                )}
              </div>
              <ul className="m-0 mb-3 list-none space-y-1 p-0 text-xs">
                {recipeLines.map((line) => {
                  const ing = ingredients.find((i) => i.id === line.refId);
                  return (
                    <li key={line.id} className="flex items-center justify-between gap-2">
                      <span>{ing ? (locale === 'cs' ? ing.nameCs : ing.nameEn) : line.refId}</span>
                      <div className="flex items-center gap-2">
                        <span className="font-display tabular-nums font-semibold">{line.grams} g</span>
                        <button
                          type="button"
                          aria-label={`${t('app.delete')} ${ing ? (locale === 'cs' ? ing.nameCs : ing.nameEn) : line.refId}`}
                          onClick={() => setRecipeLines((prev) => prev.filter((item) => item.id !== line.id))}
                          className="inline-flex min-h-[36px] min-w-[36px] cursor-pointer items-center justify-center rounded border-0 bg-transparent"
                          style={{ color: 'var(--text-danger)' }}
                        >
                          <Trash2 size={14} aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
              <div className="grid grid-cols-3 gap-2">
                <select
                  aria-label={t('stock.addIngredientToRecipeAria')}
                  value={lineIngId}
                  onChange={(e) => setLineIngId(e.target.value)}
                  className="aura-input col-span-2 text-xs"
                >
                  {ingredients.map((i) => (
                    <option key={i.id} value={i.id}>
                      {locale === 'cs' ? i.nameCs : i.nameEn}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  value={lineGrams}
                  onChange={(e) => setLineGrams(e.target.value)}
                  aria-label={t('stock.lineGramsAria')}
                  className="aura-input text-xs tabular-nums"
                />
              </div>
              <button
                type="button"
                onClick={() =>
                  setRecipeLines((prev) => [
                    ...prev,
                    {
                      id: `rl-${Date.now()}`,
                      refKind: 'INGREDIENT',
                      refId: lineIngId,
                      grams: Math.max(1, Number(lineGrams) || 50),
                    },
                  ])
                }
                className="aura-btn-secondary mt-2 w-full text-xs"
              >
                {t('stock.addRecipeLineCta')}
              </button>
            </div>

            <button type="submit" className="aura-btn-secondary w-full">
              {t('stock.createRecipeCta')}
            </button>

            {householdRecipes.some((r) => r.householdId === activeHouseholdId) && (
              <div className="flex gap-2">
                <select
                  aria-label={t('stock.newVersionTargetLabel')}
                  value={editingRecipeId}
                  onChange={(e) => setEditingRecipeId(e.target.value)}
                  className="aura-input flex-1 text-xs"
                >
                  <option value="">{t('stock.selectRecipeForNewVersion')}</option>
                  {householdRecipes
                    .filter((r) => r.householdId === activeHouseholdId)
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                </select>
                <button
                  type="button"
                  disabled={!editingRecipeId}
                  onClick={() => void handleSaveNewRecipeVersion()}
                  className="aura-btn-secondary shrink-0 text-xs"
                >
                  {t('stock.saveNewVersionCta')}
                </button>
              </div>
            )}
          </form>

          <form onSubmit={handleProduceBatch} className="space-y-3">
            <div>
              <label htmlFor="batch-recipe" className="text-sm font-medium">
                {t('stock.selectBatchRecipeLabel')}
              </label>
              <select
                id="batch-recipe"
                value={batchRecipeId || householdRecipes[0]?.id || ''}
                onChange={(e) => setBatchRecipeId(e.target.value)}
                className="aura-input"
              >
                {householdRecipes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="batch-yield" className="text-xs font-medium">
                  {t('stock.actualYieldLabel')}
                </label>
                <input
                  id="batch-yield"
                  type="number"
                  min={1}
                  value={batchYieldGrams}
                  onChange={(e) => setBatchYieldGrams(e.target.value)}
                  className="aura-input tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="batch-portions" className="text-xs font-medium">
                  {t('stock.portionsLabel')}
                </label>
                <input
                  id="batch-portions"
                  type="number"
                  min={1}
                  value={batchPortions}
                  onChange={(e) => setBatchPortions(e.target.value)}
                  className="aura-input tabular-nums"
                />
              </div>
            </div>

            <button type="submit" disabled={busy || householdRecipes.length === 0} className="aura-btn-primary w-full">
              {t('stock.produceBatchCta')}
            </button>

            {batchError && (
              <p className="m-0 text-sm font-medium" style={{ color: 'var(--text-danger)' }} role="alert">
                {batchError}
              </p>
            )}
            {batchFeedback && (
              <p className="m-0 text-sm font-medium" style={{ color: 'var(--text-accent)' }} role="status">
                {batchFeedback}
              </p>
            )}
          </form>
        </div>
      </section>
    </div>
  );
}
