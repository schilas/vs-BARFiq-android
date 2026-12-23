// We let owners record real meals with live recursive allergy checks and inspect both Layer 1 and Layer 2 nutrition.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  AlertTriangle,
  CalendarCheck,
  CheckCircle2,
  CloudDownload,
  PlusCircle,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { SafetyBadge } from '../../components/ui/SafetyBadge';
import { SearchableSelect, type SearchableOption } from '../../components/ui/SearchableSelect';
import { useAppContext } from '../../context/AppContext';
import {
  FUNCTIONAL_TAGS_BY_KEY,
  LAYER_1_MICRONUTRIENT_KEYS,
  NUTRIENT_DEFINITIONS_BY_KEY,
} from '../../data/nutrients';
import { fetchOlderHistoryOnline } from '../../db/syncEngine';
import { calculateDogNutritionalNeeds } from '../../domain/dogNeeds';
import { checkEligibility, type EligibilityCatalogContext } from '../../domain/eligibilityEngine';
import { evaluateFunctionalCoverage } from '../../domain/functionalTracker';
import { resolveStockLotCategory } from '../../domain/mealPlanner';
import {
  evaluateRollingWindowNutrition,
  snapshotToMealNutritionSummary,
} from '../../domain/nutritionEngine';
import type {
  FeedingEvent,
  FoodReferenceKind,
  PlannedMeal,
  PlannedMealItem,
} from '../../types/domain';

interface SelectableFeedSource {
  compositeKey: string;
  refKind: FoodReferenceKind;
  refId: string;
  label: string;
  sublabel: string;
  stockLotId: string | null;
}

export function DiaryView() {
  const { t } = useTranslation();
  const { db, repo, currentUser, activeHouseholdId, activeDog, locale, setActiveTab } =
    useAppContext();

  const [isEntryFormOpen, setIsEntryFormOpen] = useState(false);
  const [selectedPlanDate, setSelectedPlanDate] = useState<string>('');
  const [selectedPlannedMealId, setSelectedPlannedMealId] = useState<string | null>(null);
  const [selectedPlannedItemId, setSelectedPlannedItemId] = useState<string | null>(null);
  const [selectedSourceKey, setSelectedSourceKey] = useState('INGREDIENT:ing-beef-chuck');
  const [grams, setGrams] = useState('250');
  const [fedAt, setFedAt] = useState(() => new Date().toISOString().slice(0, 16));
  const [notes, setNotes] = useState('');
  const [overrideConfirmed, setOverrideConfirmed] = useState(false);
  const [periodDays, setPeriodDays] = useState<1 | 7 | 14 | 21 | 30 | 60>(7);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [logError, setLogError] = useState<string | null>(null);
  const [logBusy, setLogBusy] = useState(false);
  const [olderCloudFeedings, setOlderCloudFeedings] = useState<FeedingEvent[]>([]);
  const [olderCloudNote, setOlderCloudNote] = useState<string | null>(null);

  const openTriggerRef = useRef<HTMLButtonElement | null>(null);
  const entryPanelRef = useRef<HTMLDivElement | null>(null);

  // We move keyboard focus smoothly into the opened drawer and return it to the trigger button when closed.
  const closeEntryForm = () => {
    setIsEntryFormOpen(false);
    setSelectedPlannedMealId(null);
    setSelectedPlannedItemId(null);
    requestAnimationFrame(() => {
      openTriggerRef.current?.focus();
    });
  };

  useEffect(() => {
    if (isEntryFormOpen) {
      entryPanelRef.current?.focus();
    }
  }, [isEntryFormOpen]);

  const ingredients = useLiveQuery(() => db.ingredients.toArray(), [db]) ?? [];
  const catalogItems = useLiveQuery(() => db.catalogItems.toArray(), [db]) ?? [];
  const compVersions = useLiveQuery(() => db.productCompositionVersions.toArray(), [db]) ?? [];
  const recipes = useLiveQuery(() => db.recipes.toArray(), [db]) ?? [];
  const recipeVersions = useLiveQuery(() => db.recipeVersions.toArray(), [db]) ?? [];
  // We watch only the dog's simple text tag so background table updates do not reset our reading lists.
  const activeDogId = activeDog?.id ?? null;

  const stockLots =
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
  const restrictions =
    useLiveQuery(
      async () =>
        activeDogId ? await db.dogRestrictions.where('dogId').equals(activeDogId).toArray() : [],
      [db, activeDogId],
    ) ?? [];
  const snapshots =
    useLiveQuery(
      async () =>
        activeDogId
          ? await db.feedingSnapshots
              .where('dogId')
              .equals(activeDogId)
              .reverse()
              .sortBy('capturedAt')
          : [],
      [db, activeDogId],
    ) ?? [];

  // We pull the active dog's latest meal plan together with its planned slots and reservation locks
  // so owners can pick predefined portions directly inside the Diary without re-typing weights.
  const activePlanBundle = useLiveQuery(
    async () => {
      if (!activeDogId) {
        return { activePlan: null, plannedMeals: [], reservations: [] };
      }
      const dogPlans = await db.mealPlans.where('dogId').equals(activeDogId).toArray();
      const eligiblePlans = dogPlans
        .filter((p) => p.status !== 'ARCHIVED')
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      const latestPlan = eligiblePlans[0] ?? null;
      if (!latestPlan) {
        return { activePlan: null, plannedMeals: [], reservations: [] };
      }
      const [plannedMeals, reservations] = await Promise.all([
        db.plannedMeals.where('mealPlanId').equals(latestPlan.id).sortBy('plannedDate'),
        db.stockReservations.where('mealPlanId').equals(latestPlan.id).toArray(),
      ]);
      return { activePlan: latestPlan, plannedMeals, reservations };
    },
    [db, activeDogId],
  );

  const activePlan = activePlanBundle?.activePlan ?? null;
  const activePlannedMeals = useMemo(
    () => activePlanBundle?.plannedMeals ?? [],
    [activePlanBundle?.plannedMeals],
  );
  const activePlanReservations = useMemo(
    () => activePlanBundle?.reservations ?? [],
    [activePlanBundle?.reservations],
  );

  const catalogCtx: EligibilityCatalogContext = useMemo(
    () => ({
      ingredientsById: Object.fromEntries(ingredients.map((i) => [i.id, i])),
      catalogItemsById: Object.fromEntries(catalogItems.map((c) => [c.id, c])),
      compositionVersionsById: Object.fromEntries(compVersions.map((v) => [v.id, v])),
      recipeVersionsById: Object.fromEntries(recipeVersions.map((v) => [v.id, v])),
      stockLotsById: Object.fromEntries(stockLots.map((l) => [l.id, l])),
    }),
    [ingredients, catalogItems, compVersions, recipeVersions, stockLots],
  );

  // Build searchable feed options covering raw ingredients, commercial mixes, recipes, and stocked freezer portions.
  const feedSources: SelectableFeedSource[] = useMemo(() => {
    const list: SelectableFeedSource[] = [];
    for (const lot of stockLots) {
      list.push({
        compositeKey: `STOCK_LOT:${lot.id}`,
        refKind: 'STOCK_LOT',
        refId: lot.id,
        label: lot.label,
        sublabel: `${t(`stock.${lot.locationType}`)} | ${lot.remainingGrams} g`,
        stockLotId: lot.id,
      });
    }
    for (const ing of ingredients) {
      list.push({
        compositeKey: `INGREDIENT:${ing.id}`,
        refKind: 'INGREDIENT',
        refId: ing.id,
        label: locale === 'cs' ? ing.nameCs : ing.nameEn,
        sublabel: 'USDA',
        stockLotId: null,
      });
    }
    for (const item of catalogItems.filter((c) => !c.mergedIntoCatalogItemId)) {
      list.push({
        compositeKey: `CATALOG_ITEM:${item.id}`,
        refKind: 'CATALOG_ITEM',
        refId: item.id,
        label: `${item.brand} - ${locale === 'cs' ? item.nameCs : item.nameEn}`,
        sublabel: t(`catalog.status${item.verificationStatus}`),
        stockLotId: null,
      });
    }
    for (const rec of recipes) {
      list.push({
        compositeKey: `RECIPE_VERSION:${rec.activeVersionId}`,
        refKind: 'RECIPE_VERSION',
        refId: rec.activeVersionId,
        label: rec.name,
        sublabel: t('diary.recipeSublabel'),
        stockLotId: null,
      });
    }
    return list;
  }, [stockLots, ingredients, catalogItems, recipes, locale, t]);

  const activeSource =
    feedSources.find((s) => s.compositeKey === selectedSourceKey) ?? feedSources[0] ?? null;

  const liveVerdict = useMemo(() => {
    if (!activeSource) {
      return null;
    }
    return checkEligibility(activeSource.refKind, activeSource.refId, restrictions, catalogCtx);
  }, [activeSource, restrictions, catalogCtx]);

  const targets = useMemo(
    () => (activeDog ? calculateDogNutritionalNeeds(activeDog) : null),
    [activeDog],
  );

  // We organize unlogged planned portions by calendar day and slot so owners see what is still waiting to be fed.
  const { availablePlanDates, effectivePlanDate, unloggedMealsForDate } = useMemo(() => {
    if (!activePlan || activePlannedMeals.length === 0) {
      return {
        availablePlanDates: [] as string[],
        effectivePlanDate: '',
        unloggedMealsForDate: [] as Array<{
          meal: PlannedMeal;
          slotTitle: string;
          items: Array<{ item: PlannedMealItem; categoryLabel: string | null }>;
        }>,
      };
    }

    const dates = Array.from(
      new Set(activePlannedMeals.map((m) => m.plannedDate.slice(0, 10))),
    ).sort((a, b) => a.localeCompare(b));

    const isItemAlreadyLogged = (meal: PlannedMeal, item: PlannedMealItem): boolean => {
      if (item.refKind === 'STOCK_LOT') {
        const mealLocks = activePlanReservations.filter(
          (r) => r.plannedMealId === meal.id && r.stockLotId === item.refId,
        );
        if (mealLocks.length > 0) {
          return mealLocks.every((r) => r.status === 'CONSUMED');
        }
      }
      const dateKey = meal.plannedDate.slice(0, 10);
      return snapshots.some(
        (snap) =>
          snap.capturedAt.slice(0, 10) === dateKey &&
          snap.frozenItems.some(
            (fi) =>
              fi.refId === item.refId &&
              Math.abs(fi.grams - item.grams) <= 1 &&
              (fi.stockLotId === item.refId || fi.refKind === item.refKind),
          ),
      );
    };

    const todayKey = new Date().toISOString().slice(0, 10);
    const firstDateWithUnlogged = dates.find((d) =>
      activePlannedMeals
        .filter((m) => m.plannedDate.slice(0, 10) === d)
        .some((m) => m.items.some((it) => !isItemAlreadyLogged(m, it))),
    );
    const chosenDate =
      selectedPlanDate && dates.includes(selectedPlanDate)
        ? selectedPlanDate
        : dates.includes(todayKey)
          ? todayKey
          : (firstDateWithUnlogged ?? dates[0] ?? '');

    const dayMeals = activePlannedMeals
      .filter((m) => m.plannedDate.slice(0, 10) === chosenDate)
      .sort((a, b) => a.mealSlot - b.mealSlot);

    const grouped = dayMeals
      .map((meal) => {
        const remainingItems = meal.items
          .filter((item) => !isItemAlreadyLogged(meal, item))
          .map((item) => {
            let category = null;
            if (item.refKind === 'STOCK_LOT') {
              const lot = catalogCtx.stockLotsById[item.refId];
              category = lot ? resolveStockLotCategory(lot, catalogCtx) : null;
            } else if (item.refKind === 'INGREDIENT') {
              category = catalogCtx.ingredientsById[item.refId]?.category ?? null;
            }
            const categoryLabel = category ? t(`dogs.cat${category}`, { defaultValue: category }) : null;
            return { item, categoryLabel };
          });
        const slotTitle = meal.slotName?.trim()
          ? meal.slotName.trim()
          : `${t('planner.slotLabel')} ${meal.mealSlot}`;
        return { meal, slotTitle, items: remainingItems };
      })
      .filter((group) => group.items.length > 0);

    return {
      availablePlanDates: dates,
      effectivePlanDate: chosenDate,
      unloggedMealsForDate: grouped,
    };
  }, [activePlan, activePlannedMeals, activePlanReservations, snapshots, selectedPlanDate, catalogCtx, t]);

  const handleSelectPlannedPortion = (
    meal: PlannedMeal,
    slotTitle: string,
    item: PlannedMealItem,
  ) => {
    setSelectedSourceKey(`${item.refKind}:${item.refId}`);
    setGrams(String(Math.round(item.grams)));
    setNotes(slotTitle);
    setOverrideConfirmed(false);
    setSelectedPlannedMealId(meal.id);
    setSelectedPlannedItemId(item.id);
    setLogError(null);
  };

  // Compute Layer 1 period balance (Ca:P and exact EPA/DHA) and Layer 2 functional frequency over the selected rolling window.
  const { periodBalance, mealsInWindowCount, functionalReport, todayGrams } = useMemo(() => {
    if (!targets) {
      return {
        periodBalance: null,
        mealsInWindowCount: 0,
        functionalReport: null,
        todayGrams: 0,
      };
    }
    const nowIso = new Date().toISOString();
    const todayPrefix = nowIso.slice(0, 10);

    const todaySum = snapshots
      .filter((s) => s.capturedAt.slice(0, 10) === todayPrefix)
      .reduce((acc, s) => acc + s.totalGrams, 0);

    // We read directly from frozen immutable snapshots so future recipe or label edits never alter historical totals.
    const datedMeals = snapshots.map((snap) => ({
      capturedAt: snap.capturedAt,
      summary: snapshotToMealNutritionSummary(snap),
    }));

    const rolling = evaluateRollingWindowNutrition(datedMeals, targets, periodDays, nowIso);

    return {
      periodBalance: rolling.balance,
      mealsInWindowCount: rolling.mealsInWindowCount,
      functionalReport: evaluateFunctionalCoverage(snapshots, periodDays, nowIso),
      todayGrams: Math.round(todaySum),
    };
  }, [snapshots, targets, periodDays]);

  if (!activeDog || !activeHouseholdId || !currentUser) {
    return (
      <div className="aura-card p-6 text-center">
        <h1 className="mb-2 text-2xl font-bold">{t('diary.title')}</h1>
        <p className="mb-4 text-sm" style={{ color: 'var(--text-secondary)' }}>
          {t('diary.noDogPrompt')}
        </p>
        <button type="button" onClick={() => setActiveTab('dogs')} className="aura-btn-primary">
          {t('dogs.addDogCta')}
        </button>
      </div>
    );
  }

  const handleLogSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (logBusy || !activeSource || !liveVerdict) {
      return;
    }
    const numericGrams = Number(grams);
    if (!Number.isFinite(numericGrams) || numericGrams <= 0) {
      return;
    }
    if (liveVerdict.requiresWarningOnManualLog && !overrideConfirmed) {
      return;
    }
    const parsedFedAt = Date.parse(fedAt);
    const safeFedAtIso = Number.isNaN(parsedFedAt) ? new Date().toISOString() : new Date(parsedFedAt).toISOString();

    setLogBusy(true);
    setLogError(null);
    try {
      await repo.logFeedingEvent(currentUser.id, {
        householdId: activeHouseholdId,
        dogId: activeDog.id,
        plannedMealId: selectedPlannedMealId,
        fedAt: safeFedAtIso,
        items: [
          {
            refKind: activeSource.refKind,
            refId: activeSource.refId,
            label: activeSource.label,
            grams: numericGrams,
            stockLotId: activeSource.stockLotId,
          },
        ],
        notes,
        hadSafetyOverride: liveVerdict.requiresWarningOnManualLog,
      });
    } catch (err) {
      setLogError(err instanceof Error ? err.message : 'Nepodařilo se uložit krmení.');
      setLogBusy(false);
      return;
    } finally {
      setLogBusy(false);
    }

    setNotes('');
    setOverrideConfirmed(false);
    setSelectedPlannedMealId(null);
    setSelectedPlannedItemId(null);
    setStatusMessage(t('diary.savedFeedback', { label: activeSource.label, grams: numericGrams }));
  };

  const handleLoadOlderCloud = async () => {
    const cutoff90 = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
    const res = await fetchOlderHistoryOnline(activeDog.id, cutoff90);
    setOlderCloudFeedings(res.feedingEvents);
    if (res.feedingEvents.length === 0) {
      setOlderCloudNote(t('diary.olderCloudEmpty'));
    } else {
      setOlderCloudNote(null);
    }
  };

  const searchableOptions: SearchableOption[] = feedSources.map((s) => ({
    id: s.compositeKey,
    label: s.label,
    sublabel: s.sublabel,
  }));

  return (
    <div className="space-y-6">
      {/* Bento Top Row: Collapsible Feeding Logger + Daily KPI Targets */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <section aria-labelledby="diary-heading" className="aura-card p-5 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 id="diary-heading" className="m-0 text-2xl font-bold">
                {t('diary.title')}
              </h1>
              {!isEntryFormOpen && (
                <p className="m-0 mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                  {t('diary.entryFormHint')}
                </p>
              )}
            </div>

            <button
              ref={openTriggerRef}
              type="button"
              aria-expanded={isEntryFormOpen}
              aria-controls="diary-entry-panel"
              onClick={() => {
                if (isEntryFormOpen) {
                  closeEntryForm();
                } else {
                  setIsEntryFormOpen(true);
                }
              }}
              className={isEntryFormOpen ? 'aura-btn-secondary' : 'aura-btn-primary'}
            >
              {isEntryFormOpen ? (
                <>
                  <X size={17} aria-hidden="true" />
                  <span>{t('diary.closeEntryFormCta')}</span>
                </>
              ) : (
                <>
                  <PlusCircle size={18} aria-hidden="true" />
                  <span>{t('diary.logFeedingCta')}</span>
                </>
              )}
            </button>
          </div>

          {statusMessage && !isEntryFormOpen && (
            <div
              className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium"
              style={{ color: 'var(--text-accent)' }}
              role="status"
            >
              <CheckCircle2 size={16} aria-hidden="true" />
              <span>{statusMessage}</span>
            </div>
          )}

          {isEntryFormOpen && (
            <div
              id="diary-entry-panel"
              ref={entryPanelRef}
              tabIndex={-1}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.stopPropagation();
                  closeEntryForm();
                }
              }}
              className="mt-4 space-y-4 border-t pt-4 outline-none"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              {/* Predefined Portions from Active Meal Plan */}
              <div
                className="space-y-3 rounded-lg border p-3.5"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-elevated)',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="m-0 inline-flex items-center gap-1.5 text-sm font-bold">
                    <CalendarCheck size={16} aria-hidden="true" />
                    <span>{t('diary.plannedPickerTitle')}</span>
                  </h2>
                  {availablePlanDates.length > 0 && (
                    <div className="flex items-center gap-2">
                      <label htmlFor="diary-plan-date" className="text-xs font-medium">
                        {t('diary.plannedDateLabel')}
                      </label>
                      <select
                        id="diary-plan-date"
                        value={effectivePlanDate}
                        onChange={(e) => setSelectedPlanDate(e.target.value)}
                        className="aura-input w-auto py-1 text-xs"
                      >
                        {availablePlanDates.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                {!activePlan || availablePlanDates.length === 0 ? (
                  <p className="m-0 text-xs" style={{ color: 'var(--text-muted)' }}>
                    {t('diary.plannedNoActivePlan')}
                  </p>
                ) : unloggedMealsForDate.length === 0 ? (
                  <p className="m-0 text-xs" style={{ color: 'var(--text-muted)' }}>
                    {t('diary.plannedAllLogged')}
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {unloggedMealsForDate.map(({ meal, slotTitle, items }) => (
                      <div key={meal.id} className="space-y-1.5">
                        <div
                          className="text-xs font-semibold"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {slotTitle}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {items.map(({ item, categoryLabel }) => {
                            const isSelected = selectedPlannedItemId === item.id;
                            return (
                              <button
                                key={item.id}
                                type="button"
                                aria-pressed={isSelected}
                                onClick={() => handleSelectPlannedPortion(meal, slotTitle, item)}
                                className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors"
                                style={{
                                  borderColor: isSelected
                                    ? 'var(--aura-phthalo)'
                                    : 'var(--border-strong)',
                                  backgroundColor: isSelected
                                    ? 'var(--aura-phthalo)'
                                    : 'var(--bg-surface)',
                                  color: isSelected ? '#F0EDE4' : 'var(--text-primary)',
                                }}
                              >
                                <span className="font-semibold">{item.label}</span>
                                {categoryLabel && (
                                  <span className="opacity-80">({categoryLabel})</span>
                                )}
                                <span className="font-display tabular-nums font-bold">
                                  {Math.round(item.grams)} g
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                  {t('diary.manualEntryDivider')}
                </span>
                {liveVerdict && (
                  <SafetyBadge status={liveVerdict.status} result={liveVerdict} showTrace />
                )}
              </div>

              <form onSubmit={handleLogSubmit} className="space-y-4">
                <SearchableSelect
                  id="feeding-source"
                  label={t('diary.selectItemLabel')}
                  options={searchableOptions}
                  value={activeSource?.compositeKey ?? ''}
                  onChange={(val) => {
                    setSelectedSourceKey(val);
                    setSelectedPlannedMealId(null);
                    setSelectedPlannedItemId(null);
                    setOverrideConfirmed(false);
                  }}
                  placeholder={t('diary.searchFeedPlaceholder')}
                />

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="flex flex-col gap-1">
                    <label htmlFor="feeding-grams" className="text-sm font-medium">
                      {t('diary.gramsLabel')}
                    </label>
                    <input
                      id="feeding-grams"
                      type="number"
                      min={1}
                      max={5000}
                      step="1"
                      required
                      value={grams}
                      onChange={(e) => setGrams(e.target.value)}
                      className="aura-input tabular-nums"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <label htmlFor="feeding-date" className="text-sm font-medium">
                      {t('diary.dateTimeLabel')}
                    </label>
                    <input
                      id="feeding-date"
                      type="datetime-local"
                      value={fedAt}
                      onChange={(e) => setFedAt(e.target.value)}
                      className="aura-input"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="feeding-notes" className="text-sm font-medium">
                    {t('diary.notesLabel')}
                  </label>
                  <input
                    id="feeding-notes"
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="aura-input"
                    placeholder={t('diary.notesPlaceholder')}
                  />
                </div>

                {liveVerdict?.requiresWarningOnManualLog && (
                  <label
                    className="flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 text-sm"
                    style={{
                      borderColor:
                        liveVerdict.status === 'FORBIDDEN'
                          ? 'var(--safety-forbidden-bg)'
                          : 'var(--safety-verify-bg)',
                      backgroundColor: 'var(--bg-elevated)',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={overrideConfirmed}
                      onChange={(e) => setOverrideConfirmed(e.target.checked)}
                      className="mt-1 h-5 w-5 shrink-0"
                    />
                    <span>
                      {t('safety.manualOverridePrompt', { status: t(`safety.${liveVerdict.status}`) })}
                    </span>
                  </label>
                )}

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    disabled={logBusy || Boolean(liveVerdict?.requiresWarningOnManualLog && !overrideConfirmed)}
                    className="aura-btn-primary"
                  >
                    <PlusCircle size={18} aria-hidden="true" />
                    <span>{t('diary.saveFeeding')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={closeEntryForm}
                    className="aura-btn-secondary"
                  >
                    {t('app.cancel')}
                  </button>
                  {logError && (
                    <span className="text-sm font-medium" style={{ color: 'var(--text-danger)' }} role="alert">
                      {logError}
                    </span>
                  )}
                  {statusMessage && (
                    <span
                      className="inline-flex items-center gap-1.5 text-sm font-medium"
                      style={{ color: 'var(--text-accent)' }}
                      role="status"
                    >
                      <CheckCircle2 size={16} aria-hidden="true" />
                      {statusMessage}
                    </span>
                  )}
                </div>
              </form>
            </div>
          )}
        </section>

        {/* Daily Dynamic Targets KPI Card */}
        {targets && (
          <aside className="aura-card flex flex-col justify-between p-5">
            <div>
              <h2 className="m-0 mb-3 text-lg font-bold">
                {activeDog.name} - {t('diary.dailyTarget')}
              </h2>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg p-3" style={{ backgroundColor: 'var(--bg-elevated)' }}>
                  <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    {t('diary.fedToday')}
                  </div>
                  <div className="font-display tabular-nums text-2xl font-bold">
                    {todayGrams} g
                  </div>
                </div>
                <div className="rounded-lg p-3" style={{ backgroundColor: 'var(--bg-elevated)' }}>
                  <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    {t('diary.barfTargetPerDay')}
                  </div>
                  <div className="font-display tabular-nums text-2xl font-bold">
                    {targets.dailyFoodGrams} g
                  </div>
                </div>
              </div>
              <dl className="mt-4 space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <dt style={{ color: 'var(--text-muted)' }}>{t('diary.energyMerLabel')}</dt>
                  <dd className="m-0 font-display tabular-nums font-semibold">
                    {targets.merKcal} {t('app.kcal')}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt style={{ color: 'var(--text-muted)' }}>{t('diary.caPRatio')}</dt>
                  <dd className="m-0 font-display tabular-nums font-semibold">
                    {periodBalance?.caToPRatio !== null && periodBalance?.caToPRatio !== undefined
                      ? `${periodBalance.caToPRatio}:1`
                      : t('app.unknown')}{' '}
                    ({t('diary.targetShort')} {targets.caToPRatioMin}-{targets.caToPRatioMax}:1)
                  </dd>
                </div>
              </dl>
            </div>

            <div className="mt-4 flex flex-wrap gap-1.5" role="group" aria-label={t('diary.windowAriaLabel')}>
              {([1, 7, 14, 21, 30, 60] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  aria-pressed={periodDays === d}
                  onClick={() => setPeriodDays(d)}
                  className={periodDays === d ? 'aura-btn-primary flex-1 text-xs' : 'aura-btn-secondary flex-1 text-xs'}
                >
                  {d === 1
                    ? t('diary.periodDay')
                    : d === 7
                      ? t('diary.periodWeek')
                      : d === 14
                        ? t('diary.periodFortnight')
                        : d === 21
                          ? t('diary.periodThreeWeeks')
                          : d === 30
                            ? t('diary.periodMonth')
                            : t('diary.periodSixtyDays')}
                </button>
              ))}
            </div>
          </aside>
        )}
      </div>

      {/* Granular Ca:P & EPA/DHA Omega-3 Rolling Window Breakdown */}
      {targets && periodBalance && (
        <section className="aura-card p-5" aria-labelledby="granular-nutrition-heading">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 id="granular-nutrition-heading" className="m-0 text-lg font-bold">
                {t('diary.granularTitle')}
              </h2>
              <p className="m-0 mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
                {t('diary.granularHint', { days: periodDays, meals: mealsInWindowCount })}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-lg p-3" style={{ backgroundColor: 'var(--bg-elevated)' }}>
              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {t('diary.caPRatio')}
              </div>
              <div className="font-display tabular-nums text-xl font-bold">
                {periodBalance.caToPRatio !== null ? `${periodBalance.caToPRatio}:1` : t('app.unknown')}
              </div>
              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {targets.caToPRatioMin}-{targets.caToPRatioMax}:1
              </div>
            </div>

            <div className="rounded-lg p-3" style={{ backgroundColor: 'var(--bg-elevated)' }}>
              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {t('diary.caDailyLabel')}
              </div>
              <div className="font-display tabular-nums text-xl font-bold">
                {periodBalance.nutrients.ca_g.dailyAverageKnown !== null
                  ? `${periodBalance.nutrients.ca_g.dailyAverageKnown} g`
                  : t('app.unknown')}
              </div>
              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {t('diary.pDailyLabel')}:{' '}
                {periodBalance.nutrients.p_g.dailyAverageKnown !== null
                  ? `${periodBalance.nutrients.p_g.dailyAverageKnown} g`
                  : t('app.unknown')}
              </div>
            </div>

            <div className="rounded-lg p-3" style={{ backgroundColor: 'var(--bg-elevated)' }}>
              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {t('diary.epaLabel')}
              </div>
              <div className="font-display tabular-nums text-xl font-bold">
                {periodBalance.omega3Breakdown.epaDailyMg !== null
                  ? `${periodBalance.omega3Breakdown.epaDailyMg} mg`
                  : t('app.unknown')}
              </div>
            </div>

            <div className="rounded-lg p-3" style={{ backgroundColor: 'var(--bg-elevated)' }}>
              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {t('diary.dhaLabel')}
              </div>
              <div className="font-display tabular-nums text-xl font-bold">
                {periodBalance.omega3Breakdown.dhaDailyMg !== null
                  ? `${periodBalance.omega3Breakdown.dhaDailyMg} mg`
                  : t('app.unknown')}
              </div>
            </div>

            <div className="rounded-lg p-3" style={{ backgroundColor: 'var(--bg-elevated)' }}>
              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {t('diary.epaDhaCombinedLabel')}
              </div>
              <div className="font-display tabular-nums text-xl font-bold">
                {periodBalance.omega3Breakdown.epaPlusDhaDailyMg !== null
                  ? `${periodBalance.omega3Breakdown.epaPlusDhaDailyMg} mg`
                  : t('app.unknown')}
              </div>
              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {periodBalance.omega3Breakdown.targetMinEpaDhaMg !== null
                  ? `min ${periodBalance.omega3Breakdown.targetMinEpaDhaMg} mg`
                  : '-'}
              </div>
            </div>

            <div className="rounded-lg p-3" style={{ backgroundColor: 'var(--bg-elevated)' }}>
              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {t('diary.epaDhaRatioLabel')}
              </div>
              <div className="font-display tabular-nums text-xl font-bold">
                {periodBalance.omega3Breakdown.epaToDhaRatio !== null
                  ? `${periodBalance.omega3Breakdown.epaToDhaRatio}:1`
                  : t('app.unknown')}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Layer 1 Micronutrients & Layer 2 Functional Bioactives */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <section className="aura-card p-5 lg:col-span-2">
          <h2 className="m-0 text-lg font-bold">{t('diary.layer1Title')}</h2>
          <p className="mt-1 mb-4 text-xs" style={{ color: 'var(--text-muted)' }}>
            {t('diary.layer1Hint')}
          </p>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-strong)' }}>
                  <th scope="col" className="py-2 pr-3">{t('diary.colNutrient')}</th>
                  <th scope="col" className="py-2 pr-3">{t('diary.colDailyAvg')}</th>
                  <th scope="col" className="py-2 pr-3">{t('diary.colTarget')}</th>
                  <th scope="col" className="py-2">{t('diary.colStatus')}</th>
                </tr>
              </thead>
              <tbody>
                {LAYER_1_MICRONUTRIENT_KEYS.map((key) => {
                  const def = NUTRIENT_DEFINITIONS_BY_KEY[key];
                  const row = periodBalance?.nutrients[key];
                  const isUnknown = !row || row.isCompletelyUnknown;
                  const statusLabel =
                    !row || row.status === 'UNKNOWN'
                      ? t('diary.statusUnknown')
                      : row.status === 'OPTIMAL'
                        ? t('diary.statusOptimal')
                        : row.status === 'DEFICIENT'
                          ? t('diary.statusDeficient')
                          : t('diary.statusExcess');

                  return (
                    <tr key={key} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                      <td className="py-2 pr-3 font-medium">
                        {def.symbol} ({locale === 'cs' ? def.nameCs : def.nameEn})
                      </td>
                      <td className="py-2 pr-3 font-display tabular-nums">
                        {isUnknown ? (
                          <span className="italic" style={{ color: 'var(--text-muted)' }}>
                            {t('app.unknown')}
                          </span>
                        ) : (
                          <span>
                            {row.dailyAverageKnown} {def.unit}
                            {row.hasUnknownSources ? ` (+ ${t('app.unknown')})` : ''}
                          </span>
                        )}
                      </td>
                      <td className="py-2 pr-3 font-display tabular-nums" style={{ color: 'var(--text-muted)' }}>
                        {row?.targetRecommended !== null && row?.targetRecommended !== undefined
                          ? `${row.targetRecommended} ${def.unit}`
                          : '-'}
                      </td>
                      <td className="py-2 text-xs font-semibold">{statusLabel}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="aura-card p-5">
          <h2 className="m-0 mb-3 text-lg font-bold">{t('diary.layer2Title')}</h2>
          <div className="space-y-2.5">
            {functionalReport?.groups.map((group) => {
              const def = FUNCTIONAL_TAGS_BY_KEY[group.tag];
              return (
                <div
                  key={group.tag}
                  className="rounded-lg border p-3"
                  style={{
                    borderColor: group.isMissingAlert
                      ? 'var(--safety-verify-bg)'
                      : 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-elevated)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm">
                      {locale === 'cs' ? def.nameCs : def.nameEn}
                    </span>
                    <span className="font-display tabular-nums text-sm font-bold">
                      {group.servingsInWindow}/{group.recommendedServings}
                    </span>
                  </div>
                  <p className="m-0 mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
                    {locale === 'cs' ? def.descriptionCs : def.descriptionEn}
                  </p>
                  {group.isMissingAlert && (
                    <div
                      className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold"
                      style={{ color: 'var(--text-warning)' }}
                    >
                      <AlertTriangle size={14} aria-hidden="true" />
                      <span>{t('diary.layer2MissingAlert', { days: functionalReport.windowDays })}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Immutable Feeding Snapshots Timeline */}
      <section className="aura-card p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="m-0 text-lg font-bold">{t('diary.recentFeedings')}</h2>
          <button type="button" onClick={() => void handleLoadOlderCloud()} className="aura-btn-secondary text-xs">
            <CloudDownload size={15} aria-hidden="true" />
            <span>{t('diary.loadOlderCloud')}</span>
          </button>
        </div>

        {olderCloudNote && (
          <p className="mb-3 text-xs" style={{ color: 'var(--text-muted)' }} role="status">
            {olderCloudNote}
          </p>
        )}

        {snapshots.length === 0 ? (
          <p className="m-0 text-sm" style={{ color: 'var(--text-muted)' }}>
            {t('diary.noFeedings')}
          </p>
        ) : (
          <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
            {snapshots.slice(0, 15).map((snap) => (
              <div key={snap.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <div className="font-medium text-sm">
                    {snap.frozenItems.map((i) => `${i.label} (${i.grams} g)`).join(', ')}
                  </div>
                  <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    {snap.capturedAt.slice(0, 16).replace('T', ' ')} |{' '}
                    <span className="inline-flex items-center gap-1">
                      <ShieldCheck size={12} aria-hidden="true" />
                      {t('diary.snapshotFrozenBadge')}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-display tabular-nums text-sm font-bold">
                    {snap.totalGrams} g
                  </span>
                  <SafetyBadge status={snap.eligibilityStatusAtFeeding} />
                </div>
              </div>
            ))}
          </div>
        )}

        {olderCloudFeedings.length > 0 && (
          <div className="mt-4 border-t pt-3" style={{ borderColor: 'var(--border-subtle)' }}>
            <h3 className="m-0 mb-2 text-sm font-semibold">{t('diary.olderCloudTitle')}</h3>
            {olderCloudFeedings.map((ev) => (
              <div key={ev.id} className="text-xs py-1">
                {ev.fedAt.slice(0, 10)}: {ev.items.map((i) => `${i.label} (${i.grams} g)`).join(', ')}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
