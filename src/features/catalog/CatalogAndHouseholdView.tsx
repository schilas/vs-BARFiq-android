// We unite the USDA catalog, community product verification workflow, dog-filtered recipe gallery,
// household role sharing (Owner/Admin/Member), legal consent receipt, and local cache maintenance.
import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Flag,
  Lock,
  LogOut,
  PlusCircle,
  ShieldCheck,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CompressedPhotoInput } from '../../components/ui/CompressedPhotoInput';
import { SafetyBadge } from '../../components/ui/SafetyBadge';
import { useAppContext } from '../../context/AppContext';
import { pruneHistoricalLocalCache } from '../../db/syncEngine';
import {
  checkEligibility,
  evaluateCommunityRecipeSafety,
  getCannotVerifyReason,
  type CannotVerifyReasonCode,
} from '../../domain/eligibilityEngine';
import { uploadCompressedMediaToStorage } from '../../lib/supabaseClient';
import type { CatalogItemType, HouseholdRole } from '../../types/domain';

export function CatalogAndHouseholdView() {
  const { t } = useTranslation();
  const {
    db,
    repo,
    currentUser,
    households,
    activeHouseholdId,
    activeHouseholdRole,
    setActiveHouseholdId,
    activeDog,
    locale,
    pendingSyncCount,
    signOut,
    refreshHouseholds,
  } = useAppContext();

  // Community product submission state
  const [brand, setBrand] = useState('');
  const [productName, setProductName] = useState('');
  const [itemType, setItemType] = useState<CatalogItemType>('BARF_MIX');
  const [isComplete, setIsComplete] = useState(true);
  const [hasDerivatives, setHasDerivatives] = useState(false);
  const [primaryIngredientId, setPrimaryIngredientId] = useState('ing-beef-chuck');
  const [rawLabelText, setRawLabelText] = useState('Hovězí svalovina 100 %');
  const [labelPhotoDataUrl, setLabelPhotoDataUrl] = useState<string | null>(null);
  const [labelPhotoStoragePath, setLabelPhotoStoragePath] = useState<string | null>(null);
  const [pendingSyncConfirm, setPendingSyncConfirm] = useState(false);
  const [confirmPruneCache, setConfirmPruneCache] = useState(false);
  const [onlySafeRecipes, setOnlySafeRecipes] = useState(true);
  const [unlockedRecipeIds, setUnlockedRecipeIds] = useState<Record<string, boolean>>({});
  const [editingCompItemId, setEditingCompItemId] = useState<string | null>(null);
  const [editCompIngId, setEditCompIngId] = useState('ing-beef-chuck');
  const [editCompLabelText, setEditCompLabelText] = useState('');
  const [editCompComplete, setEditCompComplete] = useState(true);
  const [mergingItemId, setMergingItemId] = useState<string | null>(null);
  const [mergeTargetId, setMergeTargetId] = useState('');
  const [isCatalogExpanded, setIsCatalogExpanded] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Household sharing state
  const [newHouseholdName, setNewHouseholdName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<Exclude<HouseholdRole, 'OWNER'>>('MEMBER');
  const [joinCode, setJoinCode] = useState('');
  const [lastInviteCode, setLastInviteCode] = useState<string | null>(null);

  const ingredients = useLiveQuery(() => db.ingredients.toArray(), [db]) ?? [];
  const catalogItems =
    useLiveQuery(
      () => db.catalogItems.filter((c) => !c.mergedIntoCatalogItemId).toArray(),
      [db],
    ) ?? [];
  const compVersions = useLiveQuery(() => db.productCompositionVersions.toArray(), [db]) ?? [];
  const communityRecipes =
    useLiveQuery(() => db.recipes.filter((r) => r.isPublicCommunity).toArray(), [db]) ?? [];
  const recipeVersions = useLiveQuery(() => db.recipeVersions.toArray(), [db]) ?? [];
  // We listen using simple ID tags so catalog badges and consent receipts never flicker while saving.
  const activeDogId = activeDog?.id ?? null;
  const currentUserId = currentUser?.id ?? null;

  const restrictions =
    useLiveQuery(
      async () =>
        activeDogId ? await db.dogRestrictions.where('dogId').equals(activeDogId).toArray() : [],
      [db, activeDogId],
    ) ?? [];
  const members =
    useLiveQuery(
      async () =>
        activeHouseholdId
          ? await db.householdMembers.where('householdId').equals(activeHouseholdId).toArray()
          : [],
      [db, activeHouseholdId],
    ) ?? [];
  const latestConsent = useLiveQuery(
    async () => (currentUserId ? await repo.getLatestConsent(currentUserId) : null),
    [repo, currentUserId],
  );

  const ctx = useMemo(
    () => ({
      ingredientsById: Object.fromEntries(ingredients.map((i) => [i.id, i])),
      catalogItemsById: Object.fromEntries(catalogItems.map((c) => [c.id, c])),
      compositionVersionsById: Object.fromEntries(compVersions.map((v) => [v.id, v])),
      recipeVersionsById: Object.fromEntries(recipeVersions.map((v) => [v.id, v])),
      stockLotsById: {},
    }),
    [ingredients, catalogItems, compVersions, recipeVersions],
  );

  // We pre-compute safety badges and plain-language unverifiable reasons once when catalog or allergies change.
  const catalogItemsWithVerdicts = useMemo(
    () =>
      catalogItems.map((item) => {
        const verdict = checkEligibility('CATALOG_ITEM', item.id, restrictions, ctx);
        return {
          item,
          verdict,
          cannotVerifyReason: getCannotVerifyReason(item.id, verdict, ctx),
        };
      }),
    [catalogItems, restrictions, ctx],
  );

  const cannotVerifyReasonKeyMap: Record<CannotVerifyReasonCode, string> = {
    MISSING_COMPOSITION_LINES: 'catalog.cannotVerifyReasonMissingLines',
    GENERIC_DERIVATIVES: 'catalog.cannotVerifyReasonGenericDerivatives',
    UNSPECIFIED_SPECIES: 'catalog.cannotVerifyReasonUnspecifiedSpecies',
    UNMAPPED_INGREDIENT: 'catalog.cannotVerifyReasonUnmappedIngredient',
    INCOMPLETE_RATIOS: 'catalog.cannotVerifyReasonIncompleteRatios',
  };

  if (!currentUser || !activeHouseholdId) {
    return null;
  }

  const handleSubmitProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!brand.trim() || !productName.trim()) return;

    const effectiveComplete = isComplete && !hasDerivatives;
    await repo.submitCommunityProduct(currentUser.id, {
      brand,
      nameCs: productName,
      nameEn: productName,
      itemType,
      isCompositionComplete: effectiveComplete,
      lines: [
        {
          id: `line-${Date.now()}`,
          ingredientId: hasDerivatives ? null : primaryIngredientId,
          rawLabelText: hasDerivatives
            ? 'Maso a výrobky živočišného původu (živočišné deriváty)'
            : rawLabelText,
          percentage: effectiveComplete ? 100 : null,
          hasGenericDeclaration: hasDerivatives,
        },
      ],
      nutrientsPer100g: {
        energy_kcal: 170,
        protein_g: 17,
        fat_g: 11,
      },
      functionalTags: [],
      labelPhotoDataUrl,
      labelPhotoStoragePath,
    });

    setBrand('');
    setProductName('');
    setLabelPhotoDataUrl(null);
    setIsCatalogExpanded(true);
    setFeedback(t('catalog.productSubmittedFeedback'));
  };

  const handleCreateHousehold = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHouseholdName.trim()) return;
    const hh = await repo.createHousehold(currentUser, newHouseholdName);
    setNewHouseholdName('');
    await refreshHouseholds();
    setActiveHouseholdId(hh.id);
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    try {
      const inv = await repo.createInvitation(
        activeHouseholdId,
        currentUser.id,
        inviteEmail,
        inviteRole,
      );
      setLastInviteCode(inv.inviteCode);
      setInviteEmail('');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Chyba pozvánky.');
    }
  };

  const handleJoinInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    try {
      await repo.acceptInvitation(joinCode, currentUser);
      setJoinCode('');
      await refreshHouseholds();
      setFeedback(t('catalog.joinedHouseholdFeedback'));
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Neplatný zvací kód.');
    }
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          role="status"
          className="rounded-lg border p-3 text-sm font-medium"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--aura-phthalo)' }}
        >
          {feedback}
        </div>
      )}

      {/* Community Commercial Products + Submission Form */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="aura-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="m-0 text-2xl font-bold">{t('catalog.communityProductsTitle')}</h1>
            <button
              type="button"
              aria-expanded={isCatalogExpanded}
              aria-controls="community-products-list"
              onClick={() => setIsCatalogExpanded((prev) => !prev)}
              className="aura-btn-secondary text-xs"
            >
              {isCatalogExpanded ? (
                <ChevronUp size={15} aria-hidden="true" />
              ) : (
                <ChevronDown size={15} aria-hidden="true" />
              )}
              <span>
                {isCatalogExpanded
                  ? t('catalog.hideCommunityProductsCta', { count: catalogItemsWithVerdicts.length })
                  : t('catalog.showCommunityProductsCta', { count: catalogItemsWithVerdicts.length })}
              </span>
            </button>
          </div>

          {!isCatalogExpanded && (
            <p className="m-0 mt-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
              {t('catalog.communityProductsCollapsedHint')}
            </p>
          )}

          {isCatalogExpanded && (
            <div id="community-products-list" className="mt-3 space-y-3">
              {catalogItemsWithVerdicts.map(({ item, verdict, cannotVerifyReason }) => (
                <div
                  key={item.id}
                  className="rounded-lg border p-3.5"
                  style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold text-sm">
                        {item.brand} - {locale === 'cs' ? item.nameCs : item.nameEn}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                        <span
                          className="rounded px-2 py-0.5 font-semibold"
                          style={{
                            backgroundColor:
                              item.verificationStatus === 'VERIFIED'
                                ? '#0A5E4E'
                                : 'rgba(216, 192, 138, 0.35)',
                            color: item.verificationStatus === 'VERIFIED' ? '#F0EDE4' : 'var(--text-primary)',
                          }}
                        >
                          {t(`catalog.status${item.verificationStatus}`)} ({item.confirmationCount}/3)
                        </span>
                        <SafetyBadge status={verdict.status} />
                      </div>
                      {cannotVerifyReason && (
                        <p
                          className="m-0 mt-1.5 text-xs"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {t(cannotVerifyReasonKeyMap[cannotVerifyReason])}
                        </p>
                      )}
                    </div>

                    {item.labelPhotoDataUrl && (
                      <img
                        src={item.labelPhotoDataUrl}
                        alt={item.nameCs}
                        className="h-14 w-14 rounded object-cover"
                      />
                    )}
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    {item.verificationStatus !== 'VERIFIED' &&
                      item.createdByUserId !== currentUser.id && (
                        <button
                          type="button"
                          onClick={async () => {
                            await repo.confirmCommunityProduct(item.id, currentUser.id, false);
                            setFeedback(t('catalog.confirmSavedFeedback'));
                          }}
                          className="aura-btn-secondary text-xs"
                        >
                          <CheckCircle2 size={14} aria-hidden="true" />
                          <span>{t('catalog.confirmAccuracyCta', { count: item.confirmationCount })}</span>
                        </button>
                      )}

                    {item.verificationStatus !== 'VERIFIED' && currentUser.isSystemAdmin && (
                      <button
                        type="button"
                        onClick={async () => {
                          await repo.confirmCommunityProduct(item.id, currentUser.id, true);
                          setFeedback(t('catalog.adminVerifiedFeedback'));
                        }}
                        className="aura-btn-primary text-xs"
                      >
                        <ShieldCheck size={14} aria-hidden="true" />
                        <span>{t('catalog.adminVerifyCta')}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={async () => {
                        await repo.reportCommunityProduct(
                          item.id,
                          currentUser.id,
                          'Nahlášena nepřesnost složení na etiketě',
                        );
                        setFeedback(t('catalog.reportSentFeedback'));
                      }}
                      className="aura-btn-secondary text-xs"
                    >
                      <Flag size={14} aria-hidden="true" />
                      <span>{t('catalog.reportErrorCta')}</span>
                    </button>

                    {(currentUser.isSystemAdmin || item.createdByUserId === currentUser.id) && (
                      <button
                        type="button"
                        onClick={() => {
                          if (editingCompItemId === item.id) {
                            setEditingCompItemId(null);
                            return;
                          }
                          const activeComp = ctx.compositionVersionsById[item.activeCompositionVersionId];
                          setEditCompIngId(activeComp?.lines[0]?.ingredientId ?? 'ing-beef-chuck');
                          setEditCompLabelText(activeComp?.lines[0]?.rawLabelText ?? item.nameCs);
                          setEditCompComplete(activeComp?.isCompositionComplete ?? true);
                          setEditingCompItemId(item.id);
                          setMergingItemId(null);
                        }}
                        className="aura-btn-secondary text-xs"
                      >
                        <span>{t('catalog.newCompositionVersionCta')}</span>
                      </button>
                    )}

                    {currentUser.isSystemAdmin && catalogItems.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          if (mergingItemId === item.id) {
                            setMergingItemId(null);
                            return;
                          }
                          const firstOther = catalogItems.find((other) => other.id !== item.id);
                          setMergeTargetId(firstOther?.id ?? '');
                          setMergingItemId(item.id);
                          setEditingCompItemId(null);
                        }}
                        className="aura-btn-secondary text-xs"
                      >
                        <span>{t('catalog.mergeDuplicateCta')}</span>
                      </button>
                    )}
                  </div>

                  {editingCompItemId === item.id && (
                    <div
                      className="mt-3 space-y-2 rounded-md border p-2.5"
                      style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
                    >
                      <select
                        aria-label={t('catalog.primaryIngredientLabel')}
                        value={editCompIngId}
                        onChange={(e) => setEditCompIngId(e.target.value)}
                        className="aura-input text-xs"
                      >
                        {ingredients.map((ing) => (
                          <option key={ing.id} value={ing.id}>
                            {locale === 'cs' ? ing.nameCs : ing.nameEn}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        aria-label={t('catalog.rawLabelTextLabel')}
                        value={editCompLabelText}
                        onChange={(e) => setEditCompLabelText(e.target.value)}
                        className="aura-input text-xs"
                      />
                      <label className="flex cursor-pointer items-center gap-2 text-xs">
                        <input
                          type="checkbox"
                          checked={editCompComplete}
                          onChange={(e) => setEditCompComplete(e.target.checked)}
                          className="h-4 w-4 accent-[#0A5E4E]"
                        />
                        <span>{t('catalog.completeCompositionLabel')}</span>
                      </label>
                      <button
                        type="button"
                        onClick={async () => {
                          const existingComp = ctx.compositionVersionsById[item.activeCompositionVersionId];
                          const next = await repo.updateCommunityProductComposition(
                            currentUser.id,
                            item.id,
                            {
                              isCompositionComplete: editCompComplete,
                              lines: [
                                {
                                  id: `line-v-${Date.now()}`,
                                  ingredientId: editCompIngId,
                                  rawLabelText: editCompLabelText.trim() || item.nameCs,
                                  percentage: editCompComplete ? 100 : null,
                                  hasGenericDeclaration: !editCompComplete,
                                },
                              ],
                              nutrientsPer100g: existingComp?.nutrientsPer100g ?? {
                                energy_kcal: 170,
                                protein_g: 17,
                                fat_g: 11,
                              },
                              functionalTags: existingComp?.functionalTags ?? [],
                            },
                          );
                          setEditingCompItemId(null);
                          setFeedback(
                            t('catalog.compositionUpdatedFeedback', { version: next.versionNumber }),
                          );
                        }}
                        className="aura-btn-primary text-xs"
                      >
                        {t('catalog.saveCompositionVersionCta')}
                      </button>
                    </div>
                  )}

                  {mergingItemId === item.id && currentUser.isSystemAdmin && (
                    <div
                      className="mt-3 space-y-2 rounded-md border p-2.5"
                      style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
                    >
                      <label className="block text-xs font-medium">
                        {t('catalog.mergeTargetLabel')}
                      </label>
                      <select
                        aria-label={t('catalog.mergeTargetLabel')}
                        value={mergeTargetId}
                        onChange={(e) => setMergeTargetId(e.target.value)}
                        className="aura-input text-xs"
                      >
                        {catalogItems
                          .filter((other) => other.id !== item.id)
                          .map((other) => (
                            <option key={other.id} value={other.id}>
                              {other.brand} - {locale === 'cs' ? other.nameCs : other.nameEn}
                            </option>
                          ))}
                      </select>
                      <button
                        type="button"
                        disabled={!mergeTargetId}
                        onClick={async () => {
                          await repo.mergeDuplicateCommunityProduct(item.id, mergeTargetId);
                          setMergingItemId(null);
                          setFeedback(t('catalog.mergedDuplicateFeedback'));
                        }}
                        className="aura-btn-primary text-xs"
                      >
                        {t('catalog.confirmMergeCta')}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Submit Community Product Form */}
        <section className="aura-card p-5">
          <h2 className="m-0 mb-3 text-lg font-bold">{t('catalog.submitProductCta')}</h2>
          <form onSubmit={handleSubmitProduct} className="space-y-3">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <label htmlFor="comm-brand" className="text-xs font-medium">
                  {t('catalog.brandLabel')}
                </label>
                <input
                  id="comm-brand"
                  type="text"
                  required
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  className="aura-input"
                  placeholder={t('catalog.brandPlaceholder')}
                />
              </div>
              <div>
                <label htmlFor="comm-type" className="text-xs font-medium">
                  {t('catalog.productTypeLabel')}
                </label>
                <select
                  id="comm-type"
                  value={itemType}
                  onChange={(e) => setItemType(e.target.value as CatalogItemType)}
                  className="aura-input"
                >
                  <option value="BARF_MIX">{t('catalog.typeBARF_MIX')}</option>
                  <option value="CANNED">{t('catalog.typeCANNED')}</option>
                  <option value="TREAT">{t('catalog.typeTREAT')}</option>
                  <option value="SUPPLEMENT">{t('catalog.typeSUPPLEMENT')}</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="comm-name" className="text-xs font-medium">
                {t('catalog.productNameLabel')}
              </label>
              <input
                id="comm-name"
                type="text"
                required
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                className="aura-input"
                placeholder={t('catalog.productNamePlaceholder')}
              />
            </div>

            <div>
              <label htmlFor="comm-primary-ing" className="text-xs font-medium">
                {t('catalog.primaryIngredientLabel')}
              </label>
              <select
                id="comm-primary-ing"
                disabled={hasDerivatives}
                value={primaryIngredientId}
                onChange={(e) => setPrimaryIngredientId(e.target.value)}
                className="aura-input"
              >
                {ingredients.map((i) => (
                  <option key={i.id} value={i.id}>
                    {locale === 'cs' ? i.nameCs : i.nameEn}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="comm-label-text" className="text-xs font-medium">
                {t('catalog.rawLabelTextLabel')}
              </label>
              <input
                id="comm-label-text"
                type="text"
                value={rawLabelText}
                onChange={(e) => setRawLabelText(e.target.value)}
                className="aura-input"
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={isComplete}
                onChange={(e) => setIsComplete(e.target.checked)}
                className="h-4 w-4 accent-[#0A5E4E]"
              />
              <span>{t('catalog.completeCompositionLabel')}</span>
            </label>

            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={hasDerivatives}
                onChange={(e) => {
                  setHasDerivatives(e.target.checked);
                  if (e.target.checked) setIsComplete(false);
                }}
                className="h-4 w-4 accent-[#B45309]"
              />
              <span>{t('catalog.genericDerivativesLabel')}</span>
            </label>

            <CompressedPhotoInput
              id="comm-label-photo"
              label={t('catalog.labelPhotoField')}
              onCompressed={async (res) => {
                setLabelPhotoDataUrl(res.dataUrl);
                const path = await uploadCompressedMediaToStorage(
                  currentUser.id,
                  'labels',
                  `label-${Date.now()}`,
                  res.blob,
                  res.mimeType,
                );
                setLabelPhotoStoragePath(path);
              }}
            />

            <button type="submit" className="aura-btn-primary w-full">
              <PlusCircle size={17} aria-hidden="true" />
              <span>{t('catalog.submitProductCta')}</span>
            </button>
          </form>
        </section>
      </div>

      {/* Community Recipe Gallery: dynamically hides or locks unsafe recipes behind severe warnings */}
      <section className="aura-card p-5">
        {(() => {
          const evaluatedRecipes = communityRecipes.map((rec) => ({
            rec,
            gate: evaluateCommunityRecipeSafety(rec.activeVersionId, restrictions, ctx),
          }));
          const hiddenUnsafeCount = evaluatedRecipes.filter(
            ({ gate }) => gate.isHiddenByDefault,
          ).length;
          const visibleRecipes = evaluatedRecipes.filter(({ gate }) =>
            onlySafeRecipes ? !gate.isHiddenByDefault : true,
          );

          return (
            <>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="m-0 text-lg font-bold">{t('catalog.communityRecipesTitle')}</h2>
                <label className="inline-flex cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={onlySafeRecipes}
                    onChange={(e) => setOnlySafeRecipes(e.target.checked)}
                    className="h-4 w-4 accent-[#0A5E4E]"
                  />
                  <span>{t('catalog.onlySafeFilter')}</span>
                </label>
              </div>

              {hiddenUnsafeCount > 0 && onlySafeRecipes && (
                <div
                  role="status"
                  className="mb-3 flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium"
                  style={{
                    borderColor: '#B91C1C',
                    backgroundColor: 'rgba(185, 28, 28, 0.08)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <Lock size={14} className="shrink-0 text-[#B91C1C]" aria-hidden="true" />
                  <span>{t('catalog.hiddenUnsafeRecipesBanner', { count: hiddenUnsafeCount })}</span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {visibleRecipes.map(({ rec, gate }) => {
                  const isLocked = gate.isLockedBehindWarning;
                  const isUnlockedByUser = Boolean(unlockedRecipeIds[rec.id]);
                  const saveBlocked = isLocked && !isUnlockedByUser;

                  return (
                    <div
                      key={rec.id}
                      className="flex flex-col justify-between gap-3 rounded-lg border p-3.5"
                      style={{
                        borderColor: isLocked ? '#B91C1C' : 'var(--border-subtle)',
                        backgroundColor: isLocked
                          ? 'rgba(185, 28, 28, 0.06)'
                          : 'var(--bg-elevated)',
                      }}
                    >
                      <div className="space-y-2">
                        <div className="mb-1 flex items-start justify-between gap-2">
                          <strong className="inline-flex items-center gap-1.5 text-sm">
                            {isLocked && (
                              <Lock size={14} className="shrink-0 text-[#B91C1C]" aria-hidden="true" />
                            )}
                            <span>{rec.name}</span>
                          </strong>
                          <SafetyBadge status={gate.eligibility.status} />
                        </div>
                        <p className="m-0 text-xs" style={{ color: 'var(--text-secondary)' }}>
                          {rec.description}
                        </p>

                        {isLocked && (
                          <div
                            role="alert"
                            className="space-y-2 rounded-md border p-2.5 text-xs"
                            style={{
                              borderColor: '#B91C1C',
                              backgroundColor: 'rgba(185, 28, 28, 0.12)',
                            }}
                          >
                            <div className="flex items-center gap-1.5 font-bold text-[#991B1B] dark:text-[#FCA5A5]">
                              <AlertTriangle size={14} className="shrink-0" aria-hidden="true" />
                              <span>{t('catalog.severeLockTitle')}</span>
                            </div>
                            <ul className="m-0 list-disc pl-4 space-y-0.5 text-[11px]">
                              {gate.violatedConstraints.map((reason) => (
                                <li key={reason}>{reason}</li>
                              ))}
                            </ul>
                            <label className="flex cursor-pointer items-start gap-2 pt-1 text-[11px] font-medium">
                              <input
                                type="checkbox"
                                checked={isUnlockedByUser}
                                onChange={(e) =>
                                  setUnlockedRecipeIds((prev) => ({
                                    ...prev,
                                    [rec.id]: e.target.checked,
                                  }))
                                }
                                className="mt-0.5 h-3.5 w-3.5 accent-[#B91C1C]"
                              />
                              <span>{t('catalog.severeLockAcknowledge')}</span>
                            </label>
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={saveBlocked}
                        onClick={async () => {
                          if (saveBlocked) return;
                          await repo.copyCommunityRecipeToHousehold(
                            currentUser.id,
                            rec.id,
                            activeHouseholdId,
                          );
                          setFeedback(t('catalog.recipeCopiedFeedback', { name: rec.name }));
                        }}
                        className="aura-btn-secondary text-xs disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {saveBlocked ? (
                          <Lock size={14} aria-hidden="true" />
                        ) : (
                          <Copy size={14} aria-hidden="true" />
                        )}
                        <span>
                          {saveBlocked
                            ? t('catalog.lockedRecipeCta')
                            : t('catalog.saveRecipeToHousehold')}
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          );
        })()}
      </section>

      {/* Household Sharing (Owner / Admin / Member) + Legal Consent Receipt & Cache Maintenance */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="aura-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="m-0 text-lg font-bold">{t('catalog.householdTitle')}</h2>
            <span className="rounded px-2 py-0.5 text-xs font-semibold" style={{ backgroundColor: 'var(--bg-elevated)' }}>
              Role: {activeHouseholdRole}
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {households.map(({ household, role }) => (
              <button
                key={household.id}
                type="button"
                onClick={() => setActiveHouseholdId(household.id)}
                className={
                  household.id === activeHouseholdId
                    ? 'aura-btn-primary text-xs'
                    : 'aura-btn-secondary text-xs'
                }
              >
                {household.name} ({role})
              </button>
            ))}
          </div>

          <ul className="m-0 list-none space-y-1.5 p-0 text-sm">
            {members.map((m) => (
              <li
                key={m.id}
                className="flex items-center justify-between rounded border px-3 py-2"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <span>
                  {m.displayName} ({m.userEmail})
                </span>
                <span className="font-semibold text-xs">{m.role}</span>
              </li>
            ))}
          </ul>

          {(activeHouseholdRole === 'OWNER' || activeHouseholdRole === 'ADMIN') && (
            <form onSubmit={handleInvite} className="flex flex-wrap gap-2">
              <input
                type="email"
                required
                aria-label={t('catalog.inviteEmailLabel')}
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder={t('catalog.inviteEmailLabel')}
                className="aura-input flex-1"
              />
              <select
                aria-label={t('catalog.inviteRoleAria')}
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as Exclude<HouseholdRole, 'OWNER'>)}
                className="aura-input w-28 text-xs"
              >
                <option value="MEMBER">Member</option>
                <option value="ADMIN">Admin</option>
              </select>
              <button type="submit" className="aura-btn-secondary text-xs">
                <UserPlus size={15} aria-hidden="true" />
                <span>{t('catalog.inviteCta')}</span>
              </button>
            </form>
          )}

          {lastInviteCode && (
            <p className="m-0 text-xs font-semibold" style={{ color: 'var(--text-accent)' }} role="status">
              {t('catalog.inviteCodeReceipt')}: <span className="font-display">{lastInviteCode}</span>
            </p>
          )}

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <form onSubmit={handleCreateHousehold} className="flex gap-2">
              <input
                type="text"
                aria-label={t('catalog.newHouseholdPlaceholder')}
                value={newHouseholdName}
                onChange={(e) => setNewHouseholdName(e.target.value)}
                placeholder={t('catalog.newHouseholdPlaceholder')}
                className="aura-input text-xs"
              />
              <button type="submit" className="aura-btn-secondary shrink-0 text-xs">
                {t('app.add')}
              </button>
            </form>

            <form onSubmit={handleJoinInvite} className="flex gap-2">
              <input
                type="text"
                aria-label={t('catalog.acceptInviteLabel')}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value)}
                placeholder={t('catalog.acceptInviteLabel')}
                className="aura-input text-xs"
              />
              <button type="submit" className="aura-btn-secondary shrink-0 text-xs">
                {t('catalog.acceptInviteCta')}
              </button>
            </form>
          </div>
        </section>

        {/* Legal Consent Receipt, Cache Maintenance & Sign Out */}
        <section className="aura-card p-5 space-y-4">
          <h2 className="m-0 inline-flex items-center gap-2 text-lg font-bold">
            <ShieldCheck size={18} aria-hidden="true" />
            <span>{t('catalog.accountAndMaintenanceTitle')}</span>
          </h2>

          {latestConsent && (
            <div className="rounded-lg border p-3 text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
              <ShieldCheck size={14} className="mr-1 inline" aria-hidden="true" />
              {t('consent.acceptedReceipt', {
                version: latestConsent.consentVersion,
                date: latestConsent.acceptedAt.slice(0, 16).replace('T', ' '),
              })}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {confirmPruneCache ? (
              <span className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={async () => {
                    setConfirmPruneCache(false);
                    const res = await pruneHistoricalLocalCache(db);
                    setFeedback(
                      t('catalog.cachePrunedFeedback', { count: res.prunedFeedingEvents }),
                    );
                  }}
                  className="aura-btn-primary text-xs"
                >
                  {t('app.confirmAction')}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmPruneCache(false)}
                  className="aura-btn-secondary text-xs"
                >
                  {t('app.cancel')}
                </button>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmPruneCache(true)}
                className="aura-btn-secondary text-xs"
              >
                <Trash2 size={14} aria-hidden="true" />
                <span>{t('catalog.pruneCacheCta')}</span>
              </button>
            )}

            {pendingSyncConfirm ? (
              <div role="alert" className="flex flex-wrap items-center gap-2 text-xs">
                <span style={{ color: 'var(--text-warning)' }}>
                  {t('app.signOutPendingWarning', { count: pendingSyncCount })}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setPendingSyncConfirm(false);
                    void signOut();
                  }}
                  className="aura-btn-primary text-xs"
                >
                  {t('app.confirmAction')}
                </button>
                <button
                  type="button"
                  onClick={() => setPendingSyncConfirm(false)}
                  className="aura-btn-secondary text-xs"
                >
                  {t('app.cancel')}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (pendingSyncCount > 0) {
                    setPendingSyncConfirm(true);
                  } else {
                    void signOut();
                  }
                }}
                className="aura-btn-secondary text-xs"
              >
                <LogOut size={14} aria-hidden="true" />
                <span>{t('app.signOut')}</span>
              </button>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
