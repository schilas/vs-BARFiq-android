// We manage dog profiles, breed-based dynamic nutrition needs, hard restrictions, health logs, and veterinary PDF reports.
import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowDown, ArrowUp, FileDown, HeartPulse, Plus, ShieldAlert, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CompressedPhotoInput } from '../../components/ui/CompressedPhotoInput';
import { SearchableSelect } from '../../components/ui/SearchableSelect';
import { useAppContext } from '../../context/AppContext';
import { DOG_BREEDS } from '../../data/breeds';
import { ALLERGEN_GROUP_LABELS } from '../../data/nutrients';
import { calculateDogNutritionalNeeds } from '../../domain/dogNeeds';
import { evaluateFunctionalCoverage } from '../../domain/functionalTracker';
import {
  buildMealRoutinePreset,
  getVisibleSlotCategories,
  stripDisallowedSlotCategories,
  validateMealSlotRoutines,
  type MealRoutinePresetId,
} from '../../domain/mealRoutine';
import {
  evaluateRollingWindowNutrition,
  snapshotToMealNutritionSummary,
} from '../../domain/nutritionEngine';
import { uploadCompressedMediaToStorage } from '../../lib/supabaseClient';
import type {
  ActivityLevel,
  AllergenGroupKey,
  DietStyle,
  DogSex,
  HealthEventType,
  IngredientCategory,
  LifeStage,
  MealSlotRoutine,
  MuscleConditionScore,
  RestrictionType,
} from '../../types/domain';

// We renumber meal slots consecutively (1..N) after any addition, move, or deletion so planner slots stay predictable.
function normalizeSlots(slots: MealSlotRoutine[]): MealSlotRoutine[] {
  return slots.map((slot, idx) => ({
    ...slot,
    slotNumber: idx + 1,
  }));
}

function moveSlotItem(
  slots: MealSlotRoutine[],
  index: number,
  direction: -1 | 1,
): MealSlotRoutine[] {
  const target = index + direction;
  if (target < 0 || target >= slots.length) {
    return slots;
  }
  const copy = [...slots];
  const [moved] = copy.splice(index, 1);
  copy.splice(target, 0, moved);
  return normalizeSlots(copy);
}

function parseOptionalNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}

const MONOPROTEIN_CANDIDATES: AllergenGroupKey[] = [
  'BEEF',
  'LAMB',
  'RABBIT',
  'VENISON',
  'DUCK',
  'TURKEY',
  'CHICKEN',
  'OSTRICH',
  'PORK',
  'FISH',
];

export function DogsAndHealthView() {
  const { t } = useTranslation();
  const { db, repo, currentUser, activeHouseholdId, activeDog, setActiveDogId, locale } =
    useAppContext();

  // New / Edit Dog Profile form state
  const [name, setName] = useState('');
  const [breedId, setBreedId] = useState('breed-border-collie');
  const [sex, setSex] = useState<DogSex>('MALE');
  const [birthDate, setBirthDate] = useState('2023-06-01');
  const [isNeutered, setIsNeutered] = useState(false);
  const [weightKg, setWeightKg] = useState('20');
  const [targetWeightKg, setTargetWeightKg] = useState('20');
  const [lifeStage, setLifeStage] = useState<LifeStage>('ADULT');
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>('NORMAL');
  const [bcs, setBcs] = useState('5');
  const [mcs, setMcs] = useState<MuscleConditionScore>('NORMAL');
  const [dietStyle, setDietStyle] = useState<DietStyle>('BARF_CLASSIC');
  const [monoproteinSource, setMonoproteinSource] = useState<AllergenGroupKey>('LAMB');
  const [customMusclePct, setCustomMusclePct] = useState('70');
  const [customBonePct, setCustomBonePct] = useState('12');
  const [confirmDeleteRestId, setConfirmDeleteRestId] = useState<string | null>(null);
  const [customLiverPct, setCustomLiverPct] = useState('5');
  const [customSecretingOrganPct, setCustomSecretingOrganPct] = useState('5');
  const [customPlantPct, setCustomPlantPct] = useState('8');
  const [customKcalOverride, setCustomKcalOverride] = useState('');
  const [createSlots, setCreateSlots] = useState<MealSlotRoutine[]>([]);
  const [dogPhotoDataUrl, setDogPhotoDataUrl] = useState<string | null>(null);
  const [dogPhotoStoragePath, setDogPhotoStoragePath] = useState<string | null>(null);

  // Active dog custom diet & meal slot editor state
  const [editDietStyle, setEditDietStyle] = useState<DietStyle>('BARF_CLASSIC');
  const [editMonoSource, setEditMonoSource] = useState<AllergenGroupKey>('LAMB');
  const [editMusclePct, setEditMusclePct] = useState('70');
  const [editBonePct, setEditBonePct] = useState('12');
  const [editLiverPct, setEditLiverPct] = useState('5');
  const [editOrganPct, setEditOrganPct] = useState('5');
  const [editPlantPct, setEditPlantPct] = useState('8');
  const [editKcalOverride, setEditKcalOverride] = useState('');
  const [editSlots, setEditSlots] = useState<MealSlotRoutine[]>([]);
  const [createSlotsError, setCreateSlotsError] = useState<string | null>(null);
  const [editSlotsError, setEditSlotsError] = useState<string | null>(null);
  const [dietSavedFeedback, setDietSavedFeedback] = useState<string | null>(null);

  // Restrictions state
  const [restType, setRestType] = useState<RestrictionType>('CONFIRMED_ALLERGY');
  const [restGroup, setRestGroup] = useState<AllergenGroupKey>('POULTRY');
  const [restNotes, setRestNotes] = useState('');
  const [flaggedNotice, setFlaggedNotice] = useState<string | null>(null);

  // Health Journal state
  const [logWeightVal, setLogWeightVal] = useState('20');
  const [healthType, setHealthType] = useState<HealthEventType>('STOOL');
  const [healthTitle, setHealthTitle] = useState('');
  const [stoolScore, setStoolScore] = useState('2');
  const [symptomSeverity, setSymptomSeverity] = useState('3');
  const [medDosage, setMedDosage] = useState('');
  const [medFrequency, setMedFrequency] = useState('');
  const [vaccineBatch, setVaccineBatch] = useState('');
  const [nextDueDate, setNextDueDate] = useState('');
  const [healthNotes, setHealthNotes] = useState('');
  const [healthAttachmentDataUrl, setHealthAttachmentDataUrl] = useState<string | null>(null);
  const [pdfFeedback, setPdfFeedback] = useState<string | null>(null);

  // We memoize breed dropdown options by locale so typing in other dog form fields never rebuilds the list (PERF-8).
  const breedOptions = useMemo(
    () =>
      DOG_BREEDS.map((b) => ({
        id: b.id,
        label: locale === 'cs' ? b.nameCs : b.nameEn,
        sublabel: `${b.typicalAdultWeightMinKg}-${b.typicalAdultWeightMaxKg} kg`,
      })),
    [locale],
  );

  // We track only the active dog's text tag so health and weight lists stay steady during live updates.
  const activeDogId = activeDog?.id ?? null;

  // We mirror the selected dog's saved diet style and custom slots only when switching to a different dog ID so unsaved edits are never wiped (CQ-10).
  useEffect(() => {
    if (!activeDog) return;
    setEditDietStyle(activeDog.dietStyle ?? 'BARF_CLASSIC');
    setEditMonoSource(activeDog.monoproteinSource ?? 'LAMB');
    setEditMusclePct(String(activeDog.customMusclePct ?? 70));
    setEditBonePct(String(activeDog.customBonePct ?? 12));
    setEditLiverPct(String(activeDog.customLiverPct ?? 5));
    setEditOrganPct(String(activeDog.customSecretingOrganPct ?? 5));
    setEditPlantPct(String(activeDog.customPlantPct ?? 8));
    setEditKcalOverride(
      activeDog.customDailyKcalOverride != null ? String(activeDog.customDailyKcalOverride) : '',
    );
    setEditSlots(activeDog.mealSlotRoutines ?? []);
    setDietSavedFeedback(null);
  }, [activeDogId]);

  const restrictions =
    useLiveQuery(
      async () =>
        activeDogId ? await db.dogRestrictions.where('dogId').equals(activeDogId).toArray() : [],
      [db, activeDogId],
    ) ?? [];
  const profileVersions =
    useLiveQuery(
      async () =>
        activeDogId
          ? await db.dogProfileVersions
              .where('dogId')
              .equals(activeDogId)
              .reverse()
              .sortBy('versionNumber')
          : [],
      [db, activeDogId],
    ) ?? [];
  const weights =
    useLiveQuery(
      async () =>
        activeDogId
          ? await db.weightRecords
              .where('dogId')
              .equals(activeDogId)
              .reverse()
              .sortBy('recordedAt')
          : [],
      [db, activeDogId],
    ) ?? [];
  const healthEvents =
    useLiveQuery(
      async () =>
        activeDogId
          ? await db.healthEvents
              .where('dogId')
              .equals(activeDogId)
              .reverse()
              .sortBy('occurredAt')
          : [],
      [db, activeDogId],
    ) ?? [];
  const snapshots =
    useLiveQuery(
      async () =>
        activeDogId ? await db.feedingSnapshots.where('dogId').equals(activeDogId).toArray() : [],
      [db, activeDogId],
    ) ?? [];

  const activeTargets = useMemo(
    () => (activeDog ? calculateDogNutritionalNeeds(activeDog) : null),
    [activeDog],
  );

  if (!activeHouseholdId || !currentUser) {
    return null;
  }

  const formatSlotValidationError = (
    slots: MealSlotRoutine[],
    style: DietStyle,
    macros?: {
      musclePct?: number | null;
      bonePct?: number | null;
      liverPct?: number | null;
      organPct?: number | null;
      plantPct?: number | null;
    },
  ): string | null => {
    const check = validateMealSlotRoutines(slots, style, macros);
    if (check.valid) {
      return null;
    }
    if (check.emptyNameIndices.length > 0 || check.emptyCategoryIndices.length > 0) {
      return t('dogs.slotValidationEmpty');
    }
    const missingText = check.missingCategories.map((c) => t(`dogs.cat${c}`)).join(', ');
    return t('dogs.slotValidationMissing', { missing: missingText });
  };

  const applyPresetToSlots = (
    preset: MealRoutinePresetId,
    style: DietStyle,
    setter: React.Dispatch<React.SetStateAction<MealSlotRoutine[]>>,
    clearErr: () => void,
  ) => {
    setter(buildMealRoutinePreset(preset, style, locale));
    clearErr();
  };

  const addCustomSlot = (
    style: DietStyle,
    setter: React.Dispatch<React.SetStateAction<MealSlotRoutine[]>>,
    clearErr: () => void,
  ) => {
    const visibleCats = getVisibleSlotCategories(style);
    const defaultLabels =
      locale === 'cs' ? ['Ráno', 'Odpoledne', 'Večer'] : ['Morning', 'Afternoon', 'Evening'];
    setter((prev) =>
      normalizeSlots([
        ...prev,
        {
          slotNumber: prev.length + 1,
          name: defaultLabels[prev.length] ?? `Slot ${prev.length + 1}`,
          allowedCategories: prev.length === 0 ? visibleCats : ['MUSCLE_MEAT'],
        },
      ]),
    );
    clearErr();
  };

  const handleCreateDog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const cleanedSlots = normalizeSlots(stripDisallowedSlotCategories(createSlots, dietStyle));
    const slotError = formatSlotValidationError(
      cleanedSlots,
      dietStyle,
      dietStyle === 'CUSTOM'
        ? {
            musclePct: parseOptionalNumber(customMusclePct),
            bonePct: parseOptionalNumber(customBonePct),
            liverPct: parseOptionalNumber(customLiverPct),
            organPct: parseOptionalNumber(customSecretingOrganPct),
            plantPct: parseOptionalNumber(customPlantPct),
          }
        : undefined,
    );
    if (slotError) {
      setCreateSlotsError(slotError);
      return;
    }
    setCreateSlotsError(null);

    const created = await repo.createDog(currentUser.id, {
      householdId: activeHouseholdId,
      name,
      breedId,
      sex,
      birthDate,
      isNeutered,
      photoDataUrl: dogPhotoDataUrl,
      photoStoragePath: dogPhotoStoragePath,
      currentWeightKg: Math.max(0.5, Number(weightKg) || 10),
      targetWeightKg: Math.max(0.5, Number(targetWeightKg) || Number(weightKg) || 10),
      lifeStage,
      activityLevel,
      bcs: Math.min(9, Math.max(1, Number(bcs) || 5)),
      mcs,
      mealsPerDay: Math.max(1, cleanedSlots.length || 2),
      dietStyle,
      monoproteinSource: dietStyle === 'MONOPROTEIN' ? monoproteinSource : null,
      mealSlotRoutines: cleanedSlots,
      customMusclePct: dietStyle === 'CUSTOM' ? parseOptionalNumber(customMusclePct) : null,
      customBonePct: dietStyle === 'CUSTOM' ? parseOptionalNumber(customBonePct) : null,
      customLiverPct: dietStyle === 'CUSTOM' ? parseOptionalNumber(customLiverPct) : null,
      customSecretingOrganPct:
        dietStyle === 'CUSTOM' ? parseOptionalNumber(customSecretingOrganPct) : null,
      customPlantPct: dietStyle === 'CUSTOM' ? parseOptionalNumber(customPlantPct) : null,
      customDailyKcalOverride:
        dietStyle === 'CUSTOM' ? parseOptionalNumber(customKcalOverride) : null,
    });
    setActiveDogId(created.id);
    setName('');
    setCreateSlots([]);
    setDogPhotoDataUrl(null);
  };

  const handleQuickActivityChange = async (nextAct: ActivityLevel) => {
    if (!activeDog) return;
    await repo.updateDog(currentUser.id, activeDog.id, { activityLevel: nextAct });
  };

  const handleSaveActiveDietAndSlots = async () => {
    if (!activeDog) return;
    const normalized = normalizeSlots(stripDisallowedSlotCategories(editSlots, editDietStyle));
    const slotError = formatSlotValidationError(
      normalized,
      editDietStyle,
      editDietStyle === 'CUSTOM'
        ? {
            musclePct: parseOptionalNumber(editMusclePct),
            bonePct: parseOptionalNumber(editBonePct),
            liverPct: parseOptionalNumber(editLiverPct),
            organPct: parseOptionalNumber(editOrganPct),
            plantPct: parseOptionalNumber(editPlantPct),
          }
        : undefined,
    );
    if (slotError) {
      setEditSlotsError(slotError);
      setDietSavedFeedback(null);
      return;
    }
    setEditSlotsError(null);

    await repo.updateDog(currentUser.id, activeDog.id, {
      dietStyle: editDietStyle,
      monoproteinSource: editDietStyle === 'MONOPROTEIN' ? editMonoSource : null,
      mealSlotRoutines: normalized,
      mealsPerDay: normalized.length > 0 ? normalized.length : activeDog.mealsPerDay,
      customMusclePct: editDietStyle === 'CUSTOM' ? parseOptionalNumber(editMusclePct) : null,
      customBonePct: editDietStyle === 'CUSTOM' ? parseOptionalNumber(editBonePct) : null,
      customLiverPct: editDietStyle === 'CUSTOM' ? parseOptionalNumber(editLiverPct) : null,
      customSecretingOrganPct:
        editDietStyle === 'CUSTOM' ? parseOptionalNumber(editOrganPct) : null,
      customPlantPct: editDietStyle === 'CUSTOM' ? parseOptionalNumber(editPlantPct) : null,
      customDailyKcalOverride:
        editDietStyle === 'CUSTOM' ? parseOptionalNumber(editKcalOverride) : null,
    });
    setEditSlots(normalized);
    setDietSavedFeedback(t('dogs.customDietSavedFeedback'));
  };

  const toggleSlotCategory = (
    setter: React.Dispatch<React.SetStateAction<MealSlotRoutine[]>>,
    slotIndex: number,
    cat: IngredientCategory,
  ) => {
    setter((prev) =>
      prev.map((slot, idx) => {
        if (idx !== slotIndex) return slot;
        const exists = slot.allowedCategories.includes(cat);
        const nextCats = exists
          ? slot.allowedCategories.filter((c) => c !== cat)
          : [...slot.allowedCategories, cat];
        return { ...slot, allowedCategories: nextCats };
      }),
    );
  };

  const handleAddRestriction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDog) return;
    const res = await repo.addDogRestriction(currentUser.id, {
      dogId: activeDog.id,
      householdId: activeHouseholdId,
      restrictionType: restType,
      targetKind: 'ALLERGEN_GROUP',
      ingredientId: null,
      allergenGroup: restGroup,
      notes: restNotes,
    });
    setRestNotes('');
    if (res.flaggedPlanIds.length > 0) {
      setFlaggedNotice(t('dogs.restrictionSavedFlagged', { count: res.flaggedPlanIds.length }));
    } else {
      setFlaggedNotice(t('dogs.restrictionSavedActive'));
    }
  };

  const handleLogWeight = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDog) return;
    await repo.addWeightRecord(currentUser.id, {
      householdId: activeHouseholdId,
      dogId: activeDog.id,
      recordedAt: new Date().toISOString(),
      weightKg: Math.max(0.5, Number(logWeightVal) || activeDog.currentWeightKg),
      bcs: activeDog.bcs,
      mcs: activeDog.mcs,
      notes: 'Průběžné vážení',
    });
  };

  const handleLogHealth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDog || !healthTitle.trim()) return;
    await repo.addHealthEvent(currentUser.id, {
      householdId: activeHouseholdId,
      dogId: activeDog.id,
      eventType: healthType,
      occurredAt: new Date().toISOString(),
      title: healthTitle,
      stoolScore: healthType === 'STOOL' ? Number(stoolScore) : null,
      severity: healthType === 'SYMPTOM' ? Math.min(5, Math.max(1, Number(symptomSeverity) || 3)) : null,
      medicationDosage: healthType === 'MEDICATION' ? medDosage || null : null,
      medicationFrequency: healthType === 'MEDICATION' ? medFrequency || null : null,
      vaccineBatch: healthType === 'VACCINATION' ? vaccineBatch || null : null,
      nextDueDate: healthType === 'VACCINATION' || healthType === 'MEDICATION' ? nextDueDate || null : null,
      notes: healthNotes,
      attachmentDataUrl: healthAttachmentDataUrl,
    });
    setHealthTitle('');
    setMedDosage('');
    setMedFrequency('');
    setVaccineBatch('');
    setNextDueDate('');
    setHealthNotes('');
    setHealthAttachmentDataUrl(null);
  };

  const handleDownloadVetPdf = async () => {
    if (!activeDog || !activeTargets) return;
    // We load jsPDF only when the owner taps Export PDF so cold-start bundle size stays lean (PERF-1).
    const { generateVetReportPdf } = await import('../../domain/vetReportPdf');
    // We build the veterinary balance strictly from frozen feeding snapshots so historical edits never distort reports.
    const datedMeals = snapshots.map((s) => ({
      capturedAt: s.capturedAt,
      summary: snapshotToMealNutritionSummary(s),
    }));
    const rolling = evaluateRollingWindowNutrition(datedMeals, activeTargets, 14);
    const periodBalance = rolling.mealsInWindowCount > 0 ? rolling.balance : null;
    const functionalReport = evaluateFunctionalCoverage(snapshots, 14);

    const pdf = generateVetReportPdf({
      dog: activeDog,
      targets: activeTargets,
      restrictions,
      weights,
      healthEvents,
      periodBalance,
      functionalReport,
      locale,
    });

    if (typeof URL.createObjectURL === 'function') {
      const url = URL.createObjectURL(pdf.blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = pdf.fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      // Defer revoking the blob link slightly so Android WebView download managers never abort mid-handoff (CQ-10).
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    setPdfFeedback(t('dogs.pdfReadyFeedback', { fileName: pdf.fileName }));
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Create New Dog Form */}
        <section className="aura-card p-5">
          <h1 className="m-0 mb-4 text-2xl font-bold">{t('dogs.title')}</h1>
          <form onSubmit={handleCreateDog} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="dog-name" className="text-sm font-medium">
                  {t('dogs.nameLabel')}
                </label>
                <input
                  id="dog-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="aura-input"
                  placeholder={t('dogs.namePlaceholder')}
                />
              </div>
              <div>
                <label htmlFor="dog-dob" className="text-sm font-medium">
                  {t('dogs.birthDateLabel')}
                </label>
                <input
                  id="dog-dob"
                  type="date"
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                  className="aura-input"
                />
              </div>
            </div>

            <SearchableSelect
              id="dog-breed"
              label={t('dogs.breedLabel')}
              options={breedOptions}
              value={breedId}
              onChange={setBreedId}
              placeholder={t('dogs.breedPlaceholder')}
            />

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <label htmlFor="dog-weight" className="text-xs font-medium">
                  {t('dogs.currentWeightLabel')}
                </label>
                <input
                  id="dog-weight"
                  type="number"
                  step="0.1"
                  min={0.5}
                  value={weightKg}
                  onChange={(e) => {
                    setWeightKg(e.target.value);
                    setTargetWeightKg(e.target.value);
                  }}
                  className="aura-input tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="dog-target-weight" className="text-xs font-medium">
                  {t('dogs.targetWeightLabel')}
                </label>
                <input
                  id="dog-target-weight"
                  type="number"
                  step="0.1"
                  min={0.5}
                  value={targetWeightKg}
                  onChange={(e) => setTargetWeightKg(e.target.value)}
                  className="aura-input tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="dog-bcs" className="text-xs font-medium">
                  {t('dogs.bcsLabel')}
                </label>
                <input
                  id="dog-bcs"
                  type="number"
                  min={1}
                  max={9}
                  value={bcs}
                  onChange={(e) => setBcs(e.target.value)}
                  className="aura-input tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="dog-sex" className="text-xs font-medium">
                  {t('dogs.sexLabel')}
                </label>
                <select
                  id="dog-sex"
                  value={sex}
                  onChange={(e) => setSex(e.target.value as DogSex)}
                  className="aura-input"
                >
                  <option value="MALE">{t('dogs.sexMale')}</option>
                  <option value="FEMALE">{t('dogs.sexFemale')}</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="dog-stage" className="text-xs font-medium">
                  {t('dogs.lifeStageLabel')}
                </label>
                <select
                  id="dog-stage"
                  value={lifeStage}
                  onChange={(e) => setLifeStage(e.target.value as LifeStage)}
                  className="aura-input"
                >
                  <option value="PUPPY_GROWING">{t('dogs.stagePUPPY_GROWING')}</option>
                  <option value="YOUNG_ADULT">{t('dogs.stageYOUNG_ADULT')}</option>
                  <option value="ADULT">{t('dogs.stageADULT')}</option>
                  <option value="SENIOR">{t('dogs.stageSENIOR')}</option>
                  <option value="PREGNANT_LACTATING">{t('dogs.stagePREGNANT_LACTATING')}</option>
                </select>
              </div>
              <div>
                <label htmlFor="dog-activity" className="text-xs font-medium">
                  {t('dogs.activityLabel')}
                </label>
                <select
                  id="dog-activity"
                  value={activityLevel}
                  onChange={(e) => setActivityLevel(e.target.value as ActivityLevel)}
                  className="aura-input"
                >
                  <option value="LOW">{t('dogs.actLOW')}</option>
                  <option value="NORMAL">{t('dogs.actNORMAL')}</option>
                  <option value="HIGH">{t('dogs.actHIGH')}</option>
                  <option value="WORKING_SPORT">{t('dogs.actWORKING_SPORT')}</option>
                </select>
              </div>
              <div>
                <label htmlFor="dog-mcs" className="text-xs font-medium">
                  {t('dogs.mcsLabel')}
                </label>
                <select
                  id="dog-mcs"
                  value={mcs}
                  onChange={(e) => setMcs(e.target.value as MuscleConditionScore)}
                  className="aura-input"
                >
                  <option value="NORMAL">{t('dogs.mcsNORMAL')}</option>
                  <option value="MILD_LOSS">{t('dogs.mcsMILD_LOSS')}</option>
                  <option value="MODERATE_LOSS">{t('dogs.mcsMODERATE_LOSS')}</option>
                  <option value="SEVERE_LOSS">{t('dogs.mcsSEVERE_LOSS')}</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="dog-diet-style" className="text-xs font-medium">
                {t('dogs.dietStyleLabel')}
              </label>
              <select
                id="dog-diet-style"
                value={dietStyle}
                onChange={(e) => {
                  const nextStyle = e.target.value as DietStyle;
                  setDietStyle(nextStyle);
                  setCreateSlots((prev) => stripDisallowedSlotCategories(prev, nextStyle));
                  setCreateSlotsError(null);
                }}
                className="aura-input"
              >
                <option value="BARF_CLASSIC">{t('dogs.dietBARF_CLASSIC')}</option>
                <option value="PREY_80_10_10">{t('dogs.dietPREY_80_10_10')}</option>
                <option value="MONOPROTEIN">{t('dogs.dietMONOPROTEIN')}</option>
                <option value="CUSTOM">{t('dogs.dietCUSTOM')}</option>
              </select>
            </div>

            {dietStyle === 'CUSTOM' && (
              <div
                className="space-y-2 rounded-lg border p-3"
                style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-elevated)' }}
              >
                <div className="text-xs font-semibold">{t('dogs.customMacrosTitle')}</div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  <div>
                    <label htmlFor="create-custom-muscle" className="text-xs">
                      {t('dogs.customMuscleLabel')}
                    </label>
                    <input
                      id="create-custom-muscle"
                      type="number"
                      min={0}
                      max={100}
                      value={customMusclePct}
                      onChange={(e) => setCustomMusclePct(e.target.value)}
                      className="aura-input text-xs tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="create-custom-bone" className="text-xs">
                      {t('dogs.customBoneLabel')}
                    </label>
                    <input
                      id="create-custom-bone"
                      type="number"
                      min={0}
                      max={100}
                      value={customBonePct}
                      onChange={(e) => setCustomBonePct(e.target.value)}
                      className="aura-input text-xs tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="create-custom-liver" className="text-xs">
                      {t('dogs.customLiverLabel')}
                    </label>
                    <input
                      id="create-custom-liver"
                      type="number"
                      min={0}
                      max={100}
                      value={customLiverPct}
                      onChange={(e) => setCustomLiverPct(e.target.value)}
                      className="aura-input text-xs tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="create-custom-organ" className="text-xs">
                      {t('dogs.customOrganLabel')}
                    </label>
                    <input
                      id="create-custom-organ"
                      type="number"
                      min={0}
                      max={100}
                      value={customSecretingOrganPct}
                      onChange={(e) => setCustomSecretingOrganPct(e.target.value)}
                      className="aura-input text-xs tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="create-custom-plant" className="text-xs">
                      {t('dogs.customPlantLabel')}
                    </label>
                    <input
                      id="create-custom-plant"
                      type="number"
                      min={0}
                      max={100}
                      value={customPlantPct}
                      onChange={(e) => setCustomPlantPct(e.target.value)}
                      className="aura-input text-xs tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="create-custom-kcal" className="text-xs">
                      {t('dogs.customKcalLabel')}
                    </label>
                    <input
                      id="create-custom-kcal"
                      type="number"
                      min={100}
                      max={15000}
                      value={customKcalOverride}
                      onChange={(e) => setCustomKcalOverride(e.target.value)}
                      className="aura-input text-xs tabular-nums"
                      placeholder="Auto"
                    />
                  </div>
                </div>
              </div>
            )}

            <div
              className="space-y-2 rounded-lg border p-3"
              style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-elevated)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold">{t('dogs.slotBuilderTitle')}</span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      applyPresetToSlots('ONCE_DAILY', dietStyle, setCreateSlots, () =>
                        setCreateSlotsError(null),
                      )
                    }
                    className="aura-btn-secondary px-2 py-1 text-xs"
                  >
                    {t('dogs.slotPresetOnceDaily')}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      applyPresetToSlots('TWICE_BONES_SIDES_MORNING', dietStyle, setCreateSlots, () =>
                        setCreateSlotsError(null),
                      )
                    }
                    className="aura-btn-secondary px-2 py-1 text-xs"
                  >
                    {t('dogs.slotPresetTwiceBonesSides')}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      applyPresetToSlots('TWICE_BONES_OFFAL_MORNING', dietStyle, setCreateSlots, () =>
                        setCreateSlotsError(null),
                      )
                    }
                    className="aura-btn-secondary px-2 py-1 text-xs"
                  >
                    {t('dogs.slotPresetTwiceBonesOffal')}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      applyPresetToSlots('THREE_TIMES_BALANCED', dietStyle, setCreateSlots, () =>
                        setCreateSlotsError(null),
                      )
                    }
                    className="aura-btn-secondary px-2 py-1 text-xs"
                  >
                    {t('dogs.slotPresetThreeTimes')}
                  </button>
                  {createSlots.length < 6 && (
                    <button
                      type="button"
                      onClick={() =>
                        addCustomSlot(dietStyle, setCreateSlots, () => setCreateSlotsError(null))
                      }
                      className="aura-btn-secondary px-2 py-1 text-xs"
                    >
                      <Plus size={12} aria-hidden="true" />
                      <span>{t('dogs.addSlotCta')}</span>
                    </button>
                  )}
                </div>
              </div>
              {dietStyle === 'PREY_80_10_10' && (
                <p className="m-0 text-xs" style={{ color: 'var(--text-muted)' }}>
                  {t('dogs.slotPreyPlantHiddenNote')}
                </p>
              )}
              {createSlots.map((slot, idx) => (
                <div
                  key={`create-slot-${slot.slotNumber}`}
                  className="space-y-1.5 rounded-md border p-2"
                  style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
                >
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={slot.name}
                      onChange={(e) => {
                        setCreateSlots((prev) =>
                          prev.map((s, i) => (i === idx ? { ...s, name: e.target.value } : s)),
                        );
                        setCreateSlotsError(null);
                      }}
                      placeholder={t('dogs.slotNamePlaceholder')}
                      className="aura-input flex-1 py-1 text-xs"
                    />
                    <button
                      type="button"
                      disabled={idx === 0}
                      aria-label={t('dogs.moveSlotUpAria')}
                      onClick={() => setCreateSlots((prev) => moveSlotItem(prev, idx, -1))}
                      className="aura-btn-secondary px-1.5 py-1 text-xs disabled:opacity-40"
                    >
                      <ArrowUp size={13} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === createSlots.length - 1}
                      aria-label={t('dogs.moveSlotDownAria')}
                      onClick={() => setCreateSlots((prev) => moveSlotItem(prev, idx, 1))}
                      className="aura-btn-secondary px-1.5 py-1 text-xs disabled:opacity-40"
                    >
                      <ArrowDown size={13} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={t('dogs.removeSlotAria')}
                      onClick={() => {
                        setCreateSlots((prev) => normalizeSlots(prev.filter((_, i) => i !== idx)));
                        setCreateSlotsError(null);
                      }}
                      className="aura-btn-secondary px-2 py-1 text-xs"
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {getVisibleSlotCategories(dietStyle).map((cat) => {
                      const active = slot.allowedCategories.includes(cat);
                      return (
                        <button
                          key={cat}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            toggleSlotCategory(setCreateSlots, idx, cat);
                            setCreateSlotsError(null);
                          }}
                          className="cursor-pointer rounded border px-2 py-0.5 text-xs"
                          style={{
                            borderColor: active ? '#0A5E4E' : 'var(--border-subtle)',
                            backgroundColor: active ? '#0A5E4E' : 'transparent',
                            color: active ? '#F0EDE4' : 'var(--text-secondary)',
                          }}
                        >
                          {t(`dogs.cat${cat}`)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
              {createSlotsError && (
                <p className="m-0 text-xs font-medium" style={{ color: 'var(--text-danger)' }} role="alert">
                  {createSlotsError}
                </p>
              )}
            </div>

            {dietStyle === 'MONOPROTEIN' && (
              <div>
                <label htmlFor="dog-monoprotein" className="text-xs font-medium">
                  {t('dogs.monoproteinSourceLabel')}
                </label>
                <select
                  id="dog-monoprotein"
                  value={monoproteinSource}
                  onChange={(e) => setMonoproteinSource(e.target.value as AllergenGroupKey)}
                  className="aura-input"
                >
                  {MONOPROTEIN_CANDIDATES.map((key) => (
                    <option key={key} value={key}>
                      {locale === 'cs' ? ALLERGEN_GROUP_LABELS[key].cs : ALLERGEN_GROUP_LABELS[key].en}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <label className="inline-flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={isNeutered}
                onChange={(e) => setIsNeutered(e.target.checked)}
                className="h-4 w-4 accent-[#0A5E4E]"
              />
              <span>{t('dogs.neuteredLabel')}</span>
            </label>

            <CompressedPhotoInput
              id="dog-avatar-upload"
              onCompressed={async (res) => {
                setDogPhotoDataUrl(res.dataUrl);
                const path = await uploadCompressedMediaToStorage(
                  currentUser.id,
                  'dogs',
                  `dog-${Date.now()}`,
                  res.blob,
                  res.mimeType,
                );
                setDogPhotoStoragePath(path);
              }}
            />

            <button type="submit" className="aura-btn-primary w-full">
              <Plus size={18} aria-hidden="true" />
              <span>{t('dogs.addDogCta')}</span>
            </button>
          </form>
        </section>

        {/* Active Dog Dynamic Needs & Hard Restrictions */}
        <div className="space-y-5">
          {activeDog && activeTargets && (
            <section className="aura-card p-5">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  {activeDog.photoDataUrl && (
                    <img
                      src={activeDog.photoDataUrl}
                      alt={activeDog.name}
                      className="h-12 w-12 rounded-full object-cover"
                    />
                  )}
                  <div>
                    <h2 className="m-0 text-xl font-bold">{activeDog.name}</h2>
                    <p className="m-0 text-xs" style={{ color: 'var(--text-muted)' }}>
                      {t('dogs.ageMonthsShort', { months: activeTargets.ageMonths })} | {activeDog.currentWeightKg} kg | BCS {activeDog.bcs}/9
                    </p>
                  </div>
                </div>
                <select
                  aria-label={t('dogs.quickActivityAria')}
                  value={activeDog.activityLevel}
                  onChange={(e) => void handleQuickActivityChange(e.target.value as ActivityLevel)}
                  className="aura-input w-auto text-xs"
                >
                  <option value="LOW">{t('dogs.actLOW')}</option>
                  <option value="NORMAL">{t('dogs.actNORMAL')}</option>
                  <option value="HIGH">{t('dogs.actHIGH')}</option>
                  <option value="WORKING_SPORT">{t('dogs.actWORKING_SPORT')}</option>
                </select>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg p-2.5" style={{ backgroundColor: 'var(--bg-elevated)' }}>
                  <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{t('dogs.merPerDay')}</div>
                  <div className="font-display tabular-nums text-lg font-bold">{activeTargets.merKcal} kcal</div>
                </div>
                <div className="rounded-lg p-2.5" style={{ backgroundColor: 'var(--bg-elevated)' }}>
                  <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{t('dogs.barfPerDay')}</div>
                  <div className="font-display tabular-nums text-lg font-bold">{activeTargets.dailyFoodGrams} g</div>
                </div>
                <div className="rounded-lg p-2.5" style={{ backgroundColor: 'var(--bg-elevated)' }}>
                  <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{t('dogs.caPTarget')}</div>
                  <div className="font-display tabular-nums text-lg font-bold">
                    {activeTargets.caToPRatioMin}-{activeTargets.caToPRatioMax}
                  </div>
                </div>
              </div>

              <div className="mt-3 space-y-2.5">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <select
                    aria-label={t('dogs.dietStyleLabel')}
                    value={editDietStyle}
                    onChange={(e) => {
                      const nextStyle = e.target.value as DietStyle;
                      setEditDietStyle(nextStyle);
                      setEditSlots((prev) => stripDisallowedSlotCategories(prev, nextStyle));
                      setEditSlotsError(null);
                    }}
                    className="aura-input text-xs"
                  >
                    <option value="BARF_CLASSIC">{t('dogs.dietBARF_CLASSIC')}</option>
                    <option value="PREY_80_10_10">{t('dogs.dietPREY_80_10_10')}</option>
                    <option value="MONOPROTEIN">{t('dogs.dietMONOPROTEIN')}</option>
                    <option value="CUSTOM">{t('dogs.dietCUSTOM')}</option>
                  </select>

                  {editDietStyle === 'MONOPROTEIN' && (
                    <select
                      aria-label={t('dogs.monoproteinSourceLabel')}
                      value={editMonoSource}
                      onChange={(e) => setEditMonoSource(e.target.value as AllergenGroupKey)}
                      className="aura-input text-xs"
                    >
                      {MONOPROTEIN_CANDIDATES.map((key) => (
                        <option key={key} value={key}>
                          {locale === 'cs' ? ALLERGEN_GROUP_LABELS[key].cs : ALLERGEN_GROUP_LABELS[key].en}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {editDietStyle === 'CUSTOM' && (
                  <div
                    className="grid grid-cols-2 gap-2 rounded-lg border p-2.5 sm:grid-cols-3"
                    style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-elevated)' }}
                  >
                    <div>
                      <label htmlFor="edit-custom-muscle" className="text-xs">
                        {t('dogs.customMuscleLabel')}
                      </label>
                      <input
                        id="edit-custom-muscle"
                        type="number"
                        min={0}
                        max={100}
                        value={editMusclePct}
                        onChange={(e) => setEditMusclePct(e.target.value)}
                        className="aura-input text-xs tabular-nums"
                      />
                    </div>
                    <div>
                      <label htmlFor="edit-custom-bone" className="text-xs">
                        {t('dogs.customBoneLabel')}
                      </label>
                      <input
                        id="edit-custom-bone"
                        type="number"
                        min={0}
                        max={100}
                        value={editBonePct}
                        onChange={(e) => setEditBonePct(e.target.value)}
                        className="aura-input text-xs tabular-nums"
                      />
                    </div>
                    <div>
                      <label htmlFor="edit-custom-liver" className="text-xs">
                        {t('dogs.customLiverLabel')}
                      </label>
                      <input
                        id="edit-custom-liver"
                        type="number"
                        min={0}
                        max={100}
                        value={editLiverPct}
                        onChange={(e) => setEditLiverPct(e.target.value)}
                        className="aura-input text-xs tabular-nums"
                      />
                    </div>
                    <div>
                      <label htmlFor="edit-custom-organ" className="text-xs">
                        {t('dogs.customOrganLabel')}
                      </label>
                      <input
                        id="edit-custom-organ"
                        type="number"
                        min={0}
                        max={100}
                        value={editOrganPct}
                        onChange={(e) => setEditOrganPct(e.target.value)}
                        className="aura-input text-xs tabular-nums"
                      />
                    </div>
                    <div>
                      <label htmlFor="edit-custom-plant" className="text-xs">
                        {t('dogs.customPlantLabel')}
                      </label>
                      <input
                        id="edit-custom-plant"
                        type="number"
                        min={0}
                        max={100}
                        value={editPlantPct}
                        onChange={(e) => setEditPlantPct(e.target.value)}
                        className="aura-input text-xs tabular-nums"
                      />
                    </div>
                    <div>
                      <label htmlFor="edit-custom-kcal" className="text-xs">
                        {t('dogs.customKcalLabel')}
                      </label>
                      <input
                        id="edit-custom-kcal"
                        type="number"
                        min={100}
                        max={15000}
                        value={editKcalOverride}
                        onChange={(e) => setEditKcalOverride(e.target.value)}
                        className="aura-input text-xs tabular-nums"
                        placeholder="Auto"
                      />
                    </div>
                  </div>
                )}

                <div
                  className="space-y-2 rounded-lg border p-2.5"
                  style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold">{t('dogs.slotBuilderTitle')}</span>
                    <div className="flex flex-wrap gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          applyPresetToSlots('ONCE_DAILY', editDietStyle, setEditSlots, () =>
                            setEditSlotsError(null),
                          )
                        }
                        className="aura-btn-secondary px-2 py-1 text-xs"
                      >
                        {t('dogs.slotPresetOnceDaily')}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          applyPresetToSlots(
                            'TWICE_BONES_SIDES_MORNING',
                            editDietStyle,
                            setEditSlots,
                            () => setEditSlotsError(null),
                          )
                        }
                        className="aura-btn-secondary px-2 py-1 text-xs"
                      >
                        {t('dogs.slotPresetTwiceBonesSides')}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          applyPresetToSlots(
                            'TWICE_BONES_OFFAL_MORNING',
                            editDietStyle,
                            setEditSlots,
                            () => setEditSlotsError(null),
                          )
                        }
                        className="aura-btn-secondary px-2 py-1 text-xs"
                      >
                        {t('dogs.slotPresetTwiceBonesOffal')}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          applyPresetToSlots(
                            'THREE_TIMES_BALANCED',
                            editDietStyle,
                            setEditSlots,
                            () => setEditSlotsError(null),
                          )
                        }
                        className="aura-btn-secondary px-2 py-1 text-xs"
                      >
                        {t('dogs.slotPresetThreeTimes')}
                      </button>
                      {editSlots.length < 6 && (
                        <button
                          type="button"
                          onClick={() =>
                            addCustomSlot(editDietStyle, setEditSlots, () =>
                              setEditSlotsError(null),
                            )
                          }
                          className="aura-btn-secondary px-2 py-1 text-xs"
                        >
                          <Plus size={12} aria-hidden="true" />
                          <span>{t('dogs.addSlotCta')}</span>
                        </button>
                      )}
                    </div>
                  </div>
                  {editDietStyle === 'PREY_80_10_10' && (
                    <p className="m-0 text-xs" style={{ color: 'var(--text-muted)' }}>
                      {t('dogs.slotPreyPlantHiddenNote')}
                    </p>
                  )}
                  {editSlots.map((slot, idx) => (
                    <div
                      key={`edit-slot-${slot.slotNumber}`}
                      className="space-y-1.5 rounded-md border p-2"
                      style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
                    >
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={slot.name}
                          onChange={(e) => {
                            setEditSlots((prev) =>
                              prev.map((s, i) => (i === idx ? { ...s, name: e.target.value } : s)),
                            );
                            setEditSlotsError(null);
                          }}
                          placeholder={t('dogs.slotNamePlaceholder')}
                          className="aura-input flex-1 py-1 text-xs"
                        />
                        <button
                          type="button"
                          disabled={idx === 0}
                          aria-label={t('dogs.moveSlotUpAria')}
                          onClick={() => setEditSlots((prev) => moveSlotItem(prev, idx, -1))}
                          className="aura-btn-secondary px-1.5 py-1 text-xs disabled:opacity-40"
                        >
                          <ArrowUp size={13} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === editSlots.length - 1}
                          aria-label={t('dogs.moveSlotDownAria')}
                          onClick={() => setEditSlots((prev) => moveSlotItem(prev, idx, 1))}
                          className="aura-btn-secondary px-1.5 py-1 text-xs disabled:opacity-40"
                        >
                          <ArrowDown size={13} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={t('dogs.removeSlotAria')}
                          onClick={() => {
                            setEditSlots((prev) => normalizeSlots(prev.filter((_, i) => i !== idx)));
                            setEditSlotsError(null);
                          }}
                          className="aura-btn-secondary px-2 py-1 text-xs"
                        >
                          <Trash2 size={14} aria-hidden="true" />
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {getVisibleSlotCategories(editDietStyle).map((cat) => {
                          const active = slot.allowedCategories.includes(cat);
                          return (
                            <button
                              key={cat}
                              type="button"
                              aria-pressed={active}
                              onClick={() => {
                                toggleSlotCategory(setEditSlots, idx, cat);
                                setEditSlotsError(null);
                              }}
                              className="cursor-pointer rounded border px-2 py-0.5 text-xs"
                              style={{
                                borderColor: active ? '#0A5E4E' : 'var(--border-subtle)',
                                backgroundColor: active ? '#0A5E4E' : 'transparent',
                                color: active ? '#F0EDE4' : 'var(--text-secondary)',
                              }}
                            >
                              {t(`dogs.cat${cat}`)}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                  {editSlotsError && (
                    <p className="m-0 text-xs font-medium" style={{ color: 'var(--text-danger)' }} role="alert">
                      {editSlotsError}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => void handleSaveActiveDietAndSlots()}
                  className="aura-btn-secondary w-full text-xs"
                >
                  {t('dogs.saveCustomDietCta')}
                </button>
                {dietSavedFeedback && (
                  <p className="m-0 text-xs font-medium" style={{ color: 'var(--text-accent)' }} role="status">
                    {dietSavedFeedback}
                  </p>
                )}
              </div>

              {profileVersions.length > 0 && (
                <div className="mt-3 text-xs" style={{ color: 'var(--text-muted)' }}>
                  {t('dogs.profileHistoryTitle')}:{' '}
                  {t('dogs.profileVersionsSummary', {
                    count: profileVersions.length,
                    weight: profileVersions[0].weightKg,
                    kcal: profileVersions[0].calculatedMerKcal,
                  })}
                </div>
              )}
            </section>
          )}

          {activeDog && (
            <section className="aura-card p-5">
              <h2 className="m-0 mb-3 inline-flex items-center gap-2 text-lg font-bold">
                <ShieldAlert size={18} style={{ color: 'var(--text-danger)' }} aria-hidden="true" />
                <span>{t('dogs.restrictionsTitle')}</span>
              </h2>

              <form onSubmit={handleAddRestriction} className="mb-4 space-y-2.5">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <select
                    aria-label={t('dogs.restrictionTypeAria')}
                    value={restType}
                    onChange={(e) => setRestType(e.target.value as RestrictionType)}
                    className="aura-input text-sm"
                  >
                    <option value="CONFIRMED_ALLERGY">{t('dogs.typeCONFIRMED_ALLERGY')}</option>
                    <option value="SUSPECTED_ALLERGY">{t('dogs.typeSUSPECTED_ALLERGY')}</option>
                    <option value="INTOLERANCE">{t('dogs.typeINTOLERANCE')}</option>
                    <option value="VET_DIET_BAN">{t('dogs.typeVET_DIET_BAN')}</option>
                    <option value="PREFERENCE">{t('dogs.typePREFERENCE')}</option>
                  </select>

                  <select
                    aria-label={t('dogs.allergenGroupAria')}
                    value={restGroup}
                    onChange={(e) => setRestGroup(e.target.value as AllergenGroupKey)}
                    className="aura-input text-sm"
                  >
                    {(Object.keys(ALLERGEN_GROUP_LABELS) as AllergenGroupKey[]).map((key) => (
                      <option key={key} value={key}>
                        {locale === 'cs' ? ALLERGEN_GROUP_LABELS[key].cs : ALLERGEN_GROUP_LABELS[key].en}
                      </option>
                    ))}
                  </select>
                </div>

                <input
                  type="text"
                  aria-label={t('dogs.restrictionNotesPlaceholder')}
                  value={restNotes}
                  onChange={(e) => setRestNotes(e.target.value)}
                  placeholder={t('dogs.restrictionNotesPlaceholder')}
                  className="aura-input text-sm"
                />

                <button type="submit" className="aura-btn-secondary w-full">
                  {t('dogs.addRestrictionCta')}
                </button>
              </form>

              {flaggedNotice && (
                <p className="mb-3 text-xs font-semibold" style={{ color: 'var(--text-warning)' }} role="status">
                  {flaggedNotice}
                </p>
              )}

              <ul className="m-0 list-none space-y-2 p-0">
                {restrictions.map((r) => (
                  <li
                    key={r.id}
                    className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <div>
                      <strong>
                        {r.allergenGroup
                          ? locale === 'cs'
                            ? ALLERGEN_GROUP_LABELS[r.allergenGroup].cs
                            : ALLERGEN_GROUP_LABELS[r.allergenGroup].en
                          : r.ingredientId}
                      </strong>{' '}
                      <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        ({t(`dogs.type${r.restrictionType}`)})
                      </span>
                    </div>
                    {confirmDeleteRestId === r.id ? (
                      <span className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDeleteRestId(null);
                            void repo.deleteDogRestriction(currentUser.id, r.id);
                          }}
                          className="aura-btn-primary text-xs"
                        >
                          {t('app.confirmAction')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteRestId(null)}
                          className="aura-btn-secondary text-xs"
                        >
                          {t('app.cancel')}
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        aria-label={t('app.delete')}
                        onClick={() => setConfirmDeleteRestId(r.id)}
                        className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded border-0 bg-transparent"
                        style={{ color: 'var(--text-danger)' }}
                      >
                        <Trash2 size={16} aria-hidden="true" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>

      {/* Health Journal & Veterinary PDF Export */}
      {activeDog && (
        <section className="aura-card p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="m-0 inline-flex items-center gap-2 text-lg font-bold">
              <HeartPulse size={19} aria-hidden="true" />
              <span>{t('dogs.healthTitle')}</span>
            </h2>
            <button type="button" onClick={handleDownloadVetPdf} className="aura-btn-primary">
              <FileDown size={17} aria-hidden="true" />
              <span>{t('dogs.exportPdfCta')}</span>
            </button>
          </div>

          {pdfFeedback && (
            <p className="mb-3 text-xs font-semibold" style={{ color: 'var(--text-accent)' }} role="status">
              {pdfFeedback}
            </p>
          )}

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Weight Log + Table */}
            <div className="space-y-3">
              <form onSubmit={handleLogWeight} className="flex gap-2">
                <input
                  type="number"
                  step="0.1"
                  min={0.5}
                  aria-label={t('dogs.newWeightAria')}
                  value={logWeightVal}
                  onChange={(e) => setLogWeightVal(e.target.value)}
                  className="aura-input tabular-nums"
                />
                <button type="submit" className="aura-btn-secondary shrink-0">
                  {t('dogs.logWeightCta')}
                </button>
              </form>

              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-strong)' }}>
                    <th scope="col" className="py-1.5">{t('dogs.colDate')}</th>
                    <th scope="col" className="py-1.5">{t('dogs.colWeight')}</th>
                    <th scope="col" className="py-1.5">BCS</th>
                    <th scope="col" className="py-1.5">{t('dogs.colNotes')}</th>
                  </tr>
                </thead>
                <tbody>
                  {weights.slice(0, 8).map((w) => (
                    <tr key={w.id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                      <td className="py-1.5">{w.recordedAt.slice(0, 10)}</td>
                      <td className="py-1.5 font-display tabular-nums font-bold">{w.weightKg} kg</td>
                      <td className="py-1.5 tabular-nums">{w.bcs}/9</td>
                      <td className="py-1.5">{w.notes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Stool / Symptoms / Meds / Vet Events */}
            <div className="space-y-3">
              <form onSubmit={handleLogHealth} className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <select
                    aria-label={t('dogs.healthEventTypeAria')}
                    value={healthType}
                    onChange={(e) => setHealthType(e.target.value as HealthEventType)}
                    className="aura-input text-sm"
                  >
                    <option value="STOOL">{t('dogs.eventSTOOL')}</option>
                    <option value="SYMPTOM">{t('dogs.eventSYMPTOM')}</option>
                    <option value="MEDICATION">{t('dogs.eventMEDICATION')}</option>
                    <option value="VACCINATION">{t('dogs.eventVACCINATION')}</option>
                    <option value="VET_VISIT">{t('dogs.eventVET_VISIT')}</option>
                  </select>
                  {healthType === 'STOOL' && (
                    <input
                      type="number"
                      min={1}
                      max={7}
                      aria-label={t('dogs.stoolScoreLabel')}
                      value={stoolScore}
                      onChange={(e) => setStoolScore(e.target.value)}
                      className="aura-input tabular-nums"
                      placeholder="1-7"
                    />
                  )}
                  {healthType === 'SYMPTOM' && (
                    <input
                      type="number"
                      min={1}
                      max={5}
                      aria-label={t('dogs.symptomSeverityLabel')}
                      value={symptomSeverity}
                      onChange={(e) => setSymptomSeverity(e.target.value)}
                      className="aura-input tabular-nums"
                      placeholder="1-5"
                    />
                  )}
                </div>

                {healthType === 'MEDICATION' && (
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      aria-label={t('dogs.medicationDosageLabel')}
                      value={medDosage}
                      onChange={(e) => setMedDosage(e.target.value)}
                      placeholder={t('dogs.medicationDosageLabel')}
                      className="aura-input text-sm"
                    />
                    <input
                      type="text"
                      aria-label={t('dogs.medicationFrequencyLabel')}
                      value={medFrequency}
                      onChange={(e) => setMedFrequency(e.target.value)}
                      placeholder={t('dogs.medicationFrequencyLabel')}
                      className="aura-input text-sm"
                    />
                  </div>
                )}

                {healthType === 'VACCINATION' && (
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      aria-label={t('dogs.vaccineBatchLabel')}
                      value={vaccineBatch}
                      onChange={(e) => setVaccineBatch(e.target.value)}
                      placeholder={t('dogs.vaccineBatchLabel')}
                      className="aura-input text-sm"
                    />
                    <input
                      type="date"
                      aria-label={t('dogs.nextDueDateLabel')}
                      value={nextDueDate}
                      onChange={(e) => setNextDueDate(e.target.value)}
                      className="aura-input text-sm"
                    />
                  </div>
                )}
                <input
                  type="text"
                  required
                  value={healthTitle}
                  onChange={(e) => setHealthTitle(e.target.value)}
                  placeholder={t('dogs.healthTitlePlaceholder')}
                  className="aura-input text-sm"
                />
                <input
                  type="text"
                  value={healthNotes}
                  onChange={(e) => setHealthNotes(e.target.value)}
                  placeholder={t('dogs.healthNotesPlaceholder')}
                  className="aura-input text-sm"
                />
                <CompressedPhotoInput
                  id="health-attachment"
                  label={t('dogs.healthAttachmentLabel')}
                  onCompressed={(res) => setHealthAttachmentDataUrl(res.dataUrl)}
                />
                <button type="submit" className="aura-btn-secondary w-full">
                  {t('dogs.logHealthCta')}
                </button>
              </form>

              <div className="space-y-1.5">
                {healthEvents.slice(0, 8).map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-lg border px-3 py-2 text-xs"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <strong>
                      {ev.occurredAt.slice(0, 10)} [{t(`dogs.event${ev.eventType}`)}] {ev.title}
                    </strong>
                    {ev.stoolScore !== null && ` | ${t('dogs.stoolScoreShort', { score: ev.stoolScore })}`}
                    {ev.severity !== null && ` | ${ev.severity}/5`}
                    {ev.medicationDosage && ` | ${ev.medicationDosage}`}
                    {ev.medicationFrequency && ` (${ev.medicationFrequency})`}
                    {ev.vaccineBatch && ` | ${ev.vaccineBatch}`}
                    {ev.nextDueDate && ` | ${t('dogs.nextDueDateLabel')}: ${ev.nextDueDate}`}
                    {ev.notes && <div style={{ color: 'var(--text-muted)' }}>{ev.notes}</div>}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
