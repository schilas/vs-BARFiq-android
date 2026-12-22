// We build safe weekly BARF menus (manual, auto-generated, optimized) and stock-deducted shopping lists with optional prices.
import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { AlertTriangle, CalendarCheck, Lock, ShoppingCart, Sparkles, Unlock, Wrench } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { SafetyBadge } from '../../components/ui/SafetyBadge';
import { SearchableSelect } from '../../components/ui/SearchableSelect';
import { useAppContext } from '../../context/AppContext';
import { ALLERGEN_GROUP_LABELS } from '../../data/nutrients';
import { buildReservedGramsByLotMap, computeAvailableStockGrams } from '../../domain/ilpSolver';
import type { RetrospectiveAuditReport } from '../../domain/retrospectiveShopping';
import { buildRotationPenalties } from '../../domain/rotationEngine';

export function PlannerView() {
  const { t } = useTranslation();
  const { db, repo, currentUser, activeHouseholdId, activeDog, locale, setActiveTab } =
    useAppContext();

  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [manualLotId, setManualLotId] = useState('');
  const [manualGrams, setManualGrams] = useState('200');
  const [manualSlot, setManualSlot] = useState('1');
  const [retroDays, setRetroDays] = useState<30 | 45 | 60>(45);
  const [retroAudit, setRetroAudit] = useState<RetrospectiveAuditReport | null>(null);
  const [manualError, setManualError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmReleaseLocks, setConfirmReleaseLocks] = useState(false);

  // We pull each active plan together with its meals in one trip so the screen updates smoothly without extra redraws.
  const activeDogId = activeDog?.id ?? null;

  const ingredients = useLiveQuery(() => db.ingredients.toArray(), [db]) ?? [];
  const catalogItems =
    useLiveQuery(
      () => db.catalogItems.filter((c) => !c.mergedIntoCatalogItemId).toArray(),
      [db],
    ) ?? [];
  const recentSnapshots =
    useLiveQuery(
      async () =>
        activeDogId ? await db.feedingSnapshots.where('dogId').equals(activeDogId).toArray() : [],
      [db, activeDogId],
    ) ?? [];

  // We read only unreserved stock packs in this household so manual planning also respects strict stock-only rules.
  const householdStockState = useLiveQuery(
    async () => {
      if (!activeHouseholdId) {
        return [];
      }
      const [lots, activeReservations] = await Promise.all([
        db.stockLots
          .where('householdId')
          .equals(activeHouseholdId)
          .filter((l) => l.remainingGrams > 0)
          .toArray(),
        db.stockReservations
          .where('householdId')
          .equals(activeHouseholdId)
          .filter((r) => r.status === 'ACTIVE')
          .toArray(),
      ]);
      const reservedMap = buildReservedGramsByLotMap(activeReservations);
      return lots
        .map((lot) => ({
          lot,
          availableGrams: computeAvailableStockGrams(lot, reservedMap),
        }))
        .filter((row) => row.availableGrams > 0);
    },
    [db, activeHouseholdId],
  );

  const availableStockLots = useMemo(() => householdStockState ?? [], [householdStockState]);

  // We reuse the full repository catalog context (including recipes, commercial mixes, and depleted lots)
  // so the rotation cooldown banner always matches the planner engine (CQ-9).
  const fullEligibilityCtx = useLiveQuery(
    async () => (activeHouseholdId ? await repo.buildEligibilityContext(activeHouseholdId) : null),
    [repo, activeHouseholdId, recentSnapshots.length, availableStockLots.length],
  );

  const rotationSummary = useMemo(() => {
    if (!fullEligibilityCtx) {
      return buildRotationPenalties(recentSnapshots, [], startDate, {
        ingredientsById: Object.fromEntries(ingredients.map((i) => [i.id, i])),
        catalogItemsById: Object.fromEntries(catalogItems.map((c) => [c.id, c])),
        compositionVersionsById: {},
        recipeVersionsById: {},
        stockLotsById: Object.fromEntries(availableStockLots.map((row) => [row.lot.id, row.lot])),
      });
    }
    return buildRotationPenalties(recentSnapshots, [], startDate, fullEligibilityCtx);
  }, [fullEligibilityCtx, ingredients, catalogItems, availableStockLots, recentSnapshots, startDate]);

  const manualSourceOptions = useMemo(
    () =>
      availableStockLots.map((row) => ({
        id: row.lot.id,
        label: row.lot.label,
        sublabel: `${row.availableGrams} g`,
      })),
    [availableStockLots],
  );
  const selectedManualLotId = useMemo(() => {
    if (manualLotId && availableStockLots.some((row) => row.lot.id === manualLotId)) {
      return manualLotId;
    }
    return availableStockLots[0]?.lot.id ?? '';
  }, [manualLotId, availableStockLots]);
  const planData = useLiveQuery(
    async () => {
      if (!activeDogId) {
        return { activePlan: null, plannedMeals: [] };
      }
      const dogPlans = await db.mealPlans.where('dogId').equals(activeDogId).toArray();
      dogPlans.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      const latestPlan = dogPlans[0] ?? null;
      if (!latestPlan) {
        return { activePlan: null, plannedMeals: [] };
      }
      const meals = await db.plannedMeals
        .where('mealPlanId')
        .equals(latestPlan.id)
        .sortBy('plannedDate');
      return { activePlan: latestPlan, plannedMeals: meals };
    },
    [db, activeDogId],
  );

  const activePlan = planData?.activePlan ?? null;
  const plannedMeals = planData?.plannedMeals ?? [];
  const activePlanId = activePlan?.id ?? null;

  const activePlanReservations =
    useLiveQuery(
      async () =>
        activePlanId
          ? await db.stockReservations
              .where('mealPlanId')
              .equals(activePlanId)
              .filter((r) => r.status === 'ACTIVE')
              .toArray()
          : [],
      [db, activePlanId],
    ) ?? [];
  const totalReservedGrams = useMemo(
    () => Math.round(activePlanReservations.reduce((sum, r) => sum + r.reservedGrams, 0)),
    [activePlanReservations],
  );

  // We fetch the newest shopping list and all of its items in one combined pantry check.
  const shoppingData = useLiveQuery(
    async () => {
      if (!activeHouseholdId) {
        return { activeShoppingList: null, shoppingItems: [] };
      }
      const lists = await db.shoppingLists
        .where('householdId')
        .equals(activeHouseholdId)
        .toArray();
      lists.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      const latestList = lists[0] ?? null;
      if (!latestList) {
        return { activeShoppingList: null, shoppingItems: [] };
      }
      const items = await db.shoppingItems
        .where('shoppingListId')
        .equals(latestList.id)
        .toArray();
      return { activeShoppingList: latestList, shoppingItems: items };
    },
    [db, activeHouseholdId],
  );

  const shoppingItems = useMemo(
    () => shoppingData?.shoppingItems ?? [],
    [shoppingData?.shoppingItems],
  );

  const totalManualCost = useMemo(
    () =>
      shoppingItems.reduce(
        (sum, item) => sum + (item.manualPrice !== null ? item.manualPrice : 0),
        0,
      ),
    [shoppingItems],
  );

  if (!activeDog || !activeHouseholdId || !currentUser) {
    return (
      <div className="aura-card p-6 text-center">
        <h1 className="mb-2 text-2xl font-bold">{t('planner.title')}</h1>
        <p className="mb-4 text-sm" style={{ color: 'var(--text-secondary)' }}>
          {t('diary.noDogPrompt')}
        </p>
        <button type="button" onClick={() => setActiveTab('dogs')} className="aura-btn-primary">
          {t('dogs.addDogCta')}
        </button>
      </div>
    );
  }

  const handleAutoGenerate = async () => {
    setBusy(true);
    try {
      await repo.generateAndSaveWeeklyPlan(currentUser.id, activeDog.id, startDate, 7);
    } finally {
      setBusy(false);
    }
  };

  const handleReleaseLocks = async () => {
    if (!activePlan) return;
    setBusy(true);
    try {
      await repo.releasePlanReservations(currentUser.id, activePlan.id);
    } finally {
      setBusy(false);
    }
  };

  const handleOptimize = async () => {
    if (!activePlan) return;
    setBusy(true);
    try {
      await repo.optimizeExistingPlan(currentUser.id, activePlan.id);
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateShopping = async () => {
    if (!activePlan) return;
    setBusy(true);
    try {
      await repo.generateAndSaveShoppingList(currentUser.id, activePlan.id);
    } finally {
      setBusy(false);
    }
  };

  const handleRetrospectiveAudit = async () => {
    setBusy(true);
    try {
      const res = await repo.generateAndSaveRetrospectiveShoppingList(
        currentUser.id,
        activeDog.id,
        retroDays,
      );
      setRetroAudit(res.audit);
    } finally {
      setBusy(false);
    }
  };

  const handleManualAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setManualError(null);
    const chosen = availableStockLots.find((row) => row.lot.id === selectedManualLotId);
    if (!chosen) return;
    try {
      await repo.addManualPlannedMeal(currentUser.id, {
        householdId: activeHouseholdId,
        dogId: activeDog.id,
        mealPlanId: activePlan?.id,
        plannedDate: startDate,
        mealSlot: Number(manualSlot) || 1,
        refKind: 'STOCK_LOT',
        refId: chosen.lot.id,
        label: chosen.lot.label,
        grams: Math.max(1, Number(manualGrams) || 100),
      });
    } catch (err) {
      setManualError(err instanceof Error ? err.message : String(err));
    }
  };

  const hasEmptyStockPlan =
    Boolean(activePlan) &&
    plannedMeals.length > 0 &&
    plannedMeals.every((meal) => meal.items.length === 0);

  return (
    <div className="space-y-6">
      {/* Header & Single Primary CTA */}
      <section className="aura-card p-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="m-0 text-2xl font-bold">{t('planner.title')}</h1>
            <p className="m-0 mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
              {t('planner.subtitle', { name: activeDog.name })}
            </p>
            {rotationSummary.penalizedProteins.length > 0 && (
              <p className="m-0 mt-1 text-xs font-medium" style={{ color: 'var(--text-accent)' }}>
                {t('planner.rotationActiveBanner', {
                  proteins: rotationSummary.penalizedProteins
                    .map((g) => (locale === 'cs' ? ALLERGEN_GROUP_LABELS[g].cs : ALLERGEN_GROUP_LABELS[g].en))
                    .join(', '),
                })}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-end gap-2.5">
            <div className="flex flex-col gap-1">
              <label htmlFor="plan-start-date" className="text-xs font-medium">
                {t('planner.planDateLabel')}
              </label>
              <input
                id="plan-start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="aura-input"
              />
            </div>

            <span
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold"
              style={{
                borderColor: 'var(--aura-phthalo)',
                backgroundColor: 'var(--bg-elevated)',
                color: 'var(--text-primary)',
              }}
            >
              <Lock size={13} aria-hidden="true" />
              <span>{t('planner.strictInventoryOnlyLabel')}</span>
            </span>

            <button
              type="button"
              disabled={busy}
              onClick={() => void handleAutoGenerate()}
              className="aura-btn-primary"
            >
              <Sparkles size={17} aria-hidden="true" />
              <span>{t('planner.autoGenerateCta')}</span>
            </button>

            {activePlan && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleOptimize()}
                  className="aura-btn-secondary"
                >
                  <Wrench size={16} aria-hidden="true" />
                  <span>{t('planner.optimizeCta')}</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleGenerateShopping()}
                  className="aura-btn-secondary"
                >
                  <ShoppingCart size={16} aria-hidden="true" />
                  <span>{t('planner.generateShoppingCta')}</span>
                </button>
                {activePlanReservations.length > 0 && (
                  confirmReleaseLocks ? (
                    <span className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setConfirmReleaseLocks(false);
                          void handleReleaseLocks();
                        }}
                        className="aura-btn-primary text-xs"
                      >
                        {t('app.confirmAction')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmReleaseLocks(false)}
                        className="aura-btn-secondary text-xs"
                      >
                        {t('app.cancel')}
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setConfirmReleaseLocks(true)}
                      className="aura-btn-secondary"
                    >
                      <Unlock size={16} aria-hidden="true" />
                      <span>{t('planner.releaseLocksCta', { grams: totalReservedGrams })}</span>
                    </button>
                  )
                )}
              </>
            )}
          </div>
        </div>

        {activePlanReservations.length > 0 && (
          <div
            className="mt-3 flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium"
            style={{ borderColor: 'var(--aura-phthalo)', backgroundColor: 'var(--bg-elevated)' }}
          >
            <Lock size={14} aria-hidden="true" />
            <span>
              {t('planner.activeLocksSummary', {
                count: activePlanReservations.length,
                grams: totalReservedGrams,
              })}
            </span>
          </div>
        )}

        {activePlan?.status === 'NEEDS_REVIEW' && (
          <div
            role="alert"
            className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3.5 text-sm font-medium"
            style={{
              backgroundColor: 'var(--safety-verify-bg)',
              color: 'var(--safety-verify-fg)',
              borderColor: 'var(--safety-verify-bg)',
            }}
          >
            <span className="inline-flex items-center gap-2">
              <AlertTriangle size={18} aria-hidden="true" />
              {t('planner.needsReviewBanner')}
            </span>
            <button
              type="button"
              onClick={() => void handleOptimize()}
              className="aura-btn-primary text-xs"
            >
              {t('planner.optimizeCta')}
            </button>
          </div>
        )}
      </section>

      {/* Active Weekly Plan Grid + Manual Add */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <section className="aura-card p-5 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="m-0 inline-flex items-center gap-2 text-lg font-bold">
              <CalendarCheck size={18} aria-hidden="true" />
              <span>{activePlan ? activePlan.title : t('planner.title')}</span>
            </h2>
          </div>

          {hasEmptyStockPlan ? (
            <div
              role="status"
              className="rounded-lg border p-4 text-sm"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--bg-elevated)',
              }}
            >
              <p className="m-0 mb-3" style={{ color: 'var(--text-secondary)' }}>
                {t('planner.emptyStockPlanAlert')}
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('stock')}
                className="aura-btn-secondary text-xs"
              >
                {t('planner.goToStockCta')}
              </button>
            </div>
          ) : plannedMeals.length === 0 ? (
            <p className="m-0 text-sm" style={{ color: 'var(--text-muted)' }}>
              {t('planner.noPlans')}
            </p>
          ) : (
            <div className="space-y-3">
              {plannedMeals.map((meal) => (
                <div
                  key={meal.id}
                  className="rounded-lg border p-3.5"
                  style={{
                    borderColor: meal.needsReview
                      ? 'var(--safety-forbidden-bg)'
                      : 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-elevated)',
                  }}
                >
                  <div className="mb-1.5 flex items-center justify-between text-xs font-semibold">
                    <span>
                      {meal.plannedDate} |{' '}
                      {meal.slotName ? meal.slotName : `${t('planner.slotLabel')} ${meal.mealSlot}`}
                    </span>
                    {meal.needsReview && (
                      <span style={{ color: 'var(--text-danger)' }}>
                        {t('planner.needsReviewItemPrefix')}: {meal.reviewReason}
                      </span>
                    )}
                  </div>
                  {meal.items.length === 0 ? (
                    <p className="m-0 text-xs" style={{ color: 'var(--text-muted)' }}>
                      {t('planner.slotStockShortfall')}
                    </p>
                  ) : (
                    <ul className="m-0 list-none space-y-1.5 p-0 text-sm">
                      {meal.items.map((item) => (
                        <li key={item.id} className="flex flex-wrap items-center justify-between gap-2">
                          <span>
                            {item.label} - <strong className="font-display tabular-nums">{item.grams} g</strong>
                          </span>
                          <SafetyBadge status={item.eligibilityAtPlanTime} />
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Manual Plan Entry + Shopping List */}
        <div className="space-y-5">
          <section className="aura-card p-5">
            <h2 className="m-0 mb-3 text-base font-bold">{t('planner.manualAddTitle')}</h2>
            {manualSourceOptions.length === 0 ? (
              <p className="m-0 text-xs" style={{ color: 'var(--text-muted)' }}>
                {t('planner.manualNoStockHint')}
              </p>
            ) : (
              <form onSubmit={handleManualAdd} className="space-y-3">
                <SearchableSelect
                  id="manual-plan-ing"
                  label={t('planner.manualStockSourceLabel')}
                  options={manualSourceOptions}
                  value={selectedManualLotId}
                  onChange={setManualLotId}
                />
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="manual-plan-grams" className="text-xs font-medium">
                      {t('planner.manualGramsLabel')}
                    </label>
                    <input
                      id="manual-plan-grams"
                      type="number"
                      min={1}
                      value={manualGrams}
                      onChange={(e) => setManualGrams(e.target.value)}
                      className="aura-input tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="manual-plan-slot" className="text-xs font-medium">
                      {t('planner.slotLabel')}
                    </label>
                    <input
                      id="manual-plan-slot"
                      type="number"
                      min={1}
                      max={4}
                      value={manualSlot}
                      onChange={(e) => setManualSlot(e.target.value)}
                      className="aura-input tabular-nums"
                    />
                  </div>
                </div>
                {manualError && (
                  <p className="m-0 text-xs font-medium" style={{ color: 'var(--text-danger)' }} role="alert">
                    {manualError}
                  </p>
                )}
                <button type="submit" className="aura-btn-secondary w-full">
                  {t('app.add')}
                </button>
              </form>
            )}
          </section>

          <section className="aura-card p-5">
            <h2 className="m-0 text-base font-bold">{t('planner.retroAuditTitle')}</h2>
            <p className="mt-1 mb-3 text-xs" style={{ color: 'var(--text-muted)' }}>
              {t('planner.retroAuditHint')}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label={t('planner.retroWindowLabel')}
                value={retroDays}
                onChange={(e) => setRetroDays(Number(e.target.value) as 30 | 45 | 60)}
                className="aura-input w-auto text-xs"
              >
                <option value={30}>30 {t('app.days')}</option>
                <option value={45}>45 {t('app.days')}</option>
                <option value={60}>60 {t('app.days')}</option>
              </select>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleRetrospectiveAudit()}
                className="aura-btn-secondary flex-1 text-xs"
              >
                <ShoppingCart size={15} aria-hidden="true" />
                <span>{t('planner.retroRunCta')}</span>
              </button>
            </div>
            {retroAudit && (
              <div className="mt-3 space-y-1.5 text-xs">
                {retroAudit.keyDeficits.length === 0 && retroAudit.overexposedProteins.length === 0 ? (
                  <p className="m-0" style={{ color: 'var(--text-accent)' }} role="status">
                    {t('planner.retroNoDeficits')}
                  </p>
                ) : (
                  <>
                    {retroAudit.keyDeficits.length > 0 && (
                      <p className="m-0 font-semibold" style={{ color: 'var(--text-warning)' }} role="status">
                        {t('planner.retroDeficitsDetected', {
                          deficits: retroAudit.keyDeficits.map((d) => d.code).join(', '),
                        })}
                      </p>
                    )}
                    {retroAudit.overexposedProteins.length > 0 && (
                      <p className="m-0 font-semibold" style={{ color: 'var(--text-danger)' }} role="alert">
                        {t('planner.retroOverexposureWarning', {
                          details: retroAudit.overexposedProteins
                            .map((p) => `${p.group} (${p.sharePercent}%)`)
                            .join(', '),
                        })}
                      </p>
                    )}
                  </>
                )}
              </div>
            )}
          </section>

          <section className="aura-card p-5">
            <h2 className="m-0 text-base font-bold">{t('planner.shoppingTitle')}</h2>
            <p className="mt-1 mb-3 text-xs" style={{ color: 'var(--text-muted)' }}>
              {t('planner.shoppingPriceHint')}
            </p>

            {shoppingItems.length === 0 ? (
              <p className="m-0 text-xs" style={{ color: 'var(--text-muted)' }}>
                {t('planner.shoppingEmptyHint', { cta: t('planner.generateShoppingCta') })}
              </p>
            ) : (
              <div className="space-y-2.5">
                {shoppingItems.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-lg border p-2.5 text-sm"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <label className="flex cursor-pointer items-center gap-2 font-medium">
                        <input
                          type="checkbox"
                          checked={item.isPurchased}
                          onChange={(e) =>
                            void repo.updateShoppingItem(item.id, { isPurchased: e.target.checked })
                          }
                          className="h-4 w-4 accent-[#0A5E4E]"
                        />
                        <span className={item.isPurchased ? 'line-through opacity-60' : ''}>
                          {item.label}
                        </span>
                      </label>
                      <span className="font-display tabular-nums text-xs font-bold">
                        {t('planner.toBuyLabel')}: {item.toBuyGrams} g
                        {item.packCount && item.packSizeGrams
                          ? ` (${t('planner.packLabel', { count: item.packCount, size: item.packSizeGrams })})`
                          : ''}
                      </span>
                    </div>
                    {item.correctionReason && (
                      <div className="mt-1 text-xs font-medium" style={{ color: 'var(--text-accent)' }}>
                        {item.correctionReason}
                      </div>
                    )}
                    <div className="mt-1.5 flex items-center justify-between gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                      <span>
                        {t('planner.inStockLabel')}: {item.inStockGrams} g / {t('planner.requiredLabel')}: {item.requiredGrams} g
                      </span>
                      <input
                        type="number"
                        min={0}
                        step="1"
                        aria-label={`${item.label} - ${t('planner.manualPricePlaceholder')}`}
                        placeholder={t('planner.manualPricePlaceholder')}
                        value={item.manualPrice ?? ''}
                        onChange={(e) => {
                          const raw = e.target.value.trim();
                          void repo.updateShoppingItem(item.id, {
                            manualPrice: raw === '' ? null : Number(raw),
                          });
                        }}
                        className="w-24 rounded border px-2 py-1 text-right text-xs tabular-nums"
                        style={{
                          borderColor: 'var(--border-strong)',
                          backgroundColor: 'var(--bg-canvas)',
                          color: 'var(--text-primary)',
                        }}
                      />
                    </div>
                  </div>
                ))}

                {totalManualCost > 0 && (
                  <div className="flex justify-between border-t pt-2.5 text-sm font-bold" style={{ borderColor: 'var(--border-strong)' }}>
                    <span>{t('planner.totalManualCost')}</span>
                    <span className="font-display tabular-nums">
                      {totalManualCost} {locale === 'cs' ? 'Kč' : 'CZK'}
                    </span>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
