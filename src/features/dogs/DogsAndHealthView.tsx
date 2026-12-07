// We manage dog profiles, breed-based dynamic nutrition needs, hard restrictions, health logs, and veterinary PDF reports.
import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { FileDown, HeartPulse, Plus, ShieldAlert, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CompressedPhotoInput } from '../../components/ui/CompressedPhotoInput';
import { SearchableSelect } from '../../components/ui/SearchableSelect';
import { useAppContext } from '../../context/AppContext';
import { DOG_BREEDS } from '../../data/breeds';
import { ALLERGEN_GROUP_LABELS } from '../../data/nutrients';
import { calculateDogNutritionalNeeds } from '../../domain/dogNeeds';
import { evaluateFunctionalCoverage } from '../../domain/functionalTracker';
import {
  evaluateRollingWindowNutrition,
  snapshotToMealNutritionSummary,
} from '../../domain/nutritionEngine';
import { generateVetReportPdf } from '../../domain/vetReportPdf';
import { uploadCompressedMediaToStorage } from '../../lib/supabaseClient';
import type {
  ActivityLevel,
  AllergenGroupKey,
  DietStyle,
  DogSex,
  HealthEventType,
  LifeStage,
  MealSlotRoutine,
  MuscleConditionScore,
  RestrictionType,
} from '../../types/domain';

const MORNING_BONES_EVENING_MUSCLE_ROUTINE: MealSlotRoutine[] = [
  { slotNumber: 1, name: 'Ráno: Kosti', allowedCategories: ['RAW_MEATY_BONE'] },
  {
    slotNumber: 2,
    name: 'Večer: Maso a orgány',
    allowedCategories: ['MUSCLE_MEAT', 'LIVER', 'SECRETING_ORGAN', 'VEGETABLE', 'FRUIT'],
  },
];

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
  const [routinePreset, setRoutinePreset] = useState<'STANDARD' | 'MORNING_BONES'>('STANDARD');
  const [dogPhotoDataUrl, setDogPhotoDataUrl] = useState<string | null>(null);
  const [dogPhotoStoragePath, setDogPhotoStoragePath] = useState<string | null>(null);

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

  // We track only the active dog's text tag so health and weight lists stay steady during live updates.
  const activeDogId = activeDog?.id ?? null;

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

  const handleCreateDog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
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
      mealsPerDay: 2,
      dietStyle,
      monoproteinSource: dietStyle === 'MONOPROTEIN' ? monoproteinSource : null,
      mealSlotRoutines:
        routinePreset === 'MORNING_BONES' ? MORNING_BONES_EVENING_MUSCLE_ROUTINE : [],
    });
    setActiveDogId(created.id);
    setName('');
    setDogPhotoDataUrl(null);
  };

  const handleQuickActivityChange = async (nextAct: ActivityLevel) => {
    if (!activeDog) return;
    await repo.updateDog(currentUser.id, activeDog.id, { activityLevel: nextAct });
  };

  const handleQuickDietStyleChange = async (
    nextStyle: DietStyle,
    nextMono: AllergenGroupKey | null,
    nextRoutines: MealSlotRoutine[],
  ) => {
    if (!activeDog) return;
    await repo.updateDog(currentUser.id, activeDog.id, {
      dietStyle: nextStyle,
      monoproteinSource: nextStyle === 'MONOPROTEIN' ? nextMono ?? 'LAMB' : null,
      mealSlotRoutines: nextRoutines,
    });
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

  const handleDownloadVetPdf = () => {
    if (!activeDog || !activeTargets) return;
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
      URL.revokeObjectURL(url);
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
              options={DOG_BREEDS.map((b) => ({
                id: b.id,
                label: locale === 'cs' ? b.nameCs : b.nameEn,
                sublabel: `${b.typicalAdultWeightMinKg}-${b.typicalAdultWeightMaxKg} kg`,
              }))}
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

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="dog-diet-style" className="text-xs font-medium">
                  {t('dogs.dietStyleLabel')}
                </label>
                <select
                  id="dog-diet-style"
                  value={dietStyle}
                  onChange={(e) => setDietStyle(e.target.value as DietStyle)}
                  className="aura-input"
                >
                  <option value="BARF_CLASSIC">{t('dogs.dietBARF_CLASSIC')}</option>
                  <option value="PREY_80_10_10">{t('dogs.dietPREY_80_10_10')}</option>
                  <option value="MONOPROTEIN">{t('dogs.dietMONOPROTEIN')}</option>
                </select>
              </div>
              <div>
                <label htmlFor="dog-routine" className="text-xs font-medium">
                  {t('dogs.mealRoutineLabel')}
                </label>
                <select
                  id="dog-routine"
                  value={routinePreset}
                  onChange={(e) => setRoutinePreset(e.target.value as 'STANDARD' | 'MORNING_BONES')}
                  className="aura-input"
                >
                  <option value="STANDARD">{t('dogs.routineStandard')}</option>
                  <option value="MORNING_BONES">{t('dogs.routineMorningBonesEveningMuscle')}</option>
                </select>
              </div>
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

              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <select
                  aria-label={t('dogs.dietStyleLabel')}
                  value={activeDog.dietStyle ?? 'BARF_CLASSIC'}
                  onChange={(e) =>
                    void handleQuickDietStyleChange(
                      e.target.value as DietStyle,
                      activeDog.monoproteinSource ?? 'LAMB',
                      activeDog.mealSlotRoutines ?? [],
                    )
                  }
                  className="aura-input text-xs"
                >
                  <option value="BARF_CLASSIC">{t('dogs.dietBARF_CLASSIC')}</option>
                  <option value="PREY_80_10_10">{t('dogs.dietPREY_80_10_10')}</option>
                  <option value="MONOPROTEIN">{t('dogs.dietMONOPROTEIN')}</option>
                </select>

                <select
                  aria-label={t('dogs.mealRoutineLabel')}
                  value={(activeDog.mealSlotRoutines?.length ?? 0) > 0 ? 'MORNING_BONES' : 'STANDARD'}
                  onChange={(e) =>
                    void handleQuickDietStyleChange(
                      activeDog.dietStyle ?? 'BARF_CLASSIC',
                      activeDog.monoproteinSource ?? null,
                      e.target.value === 'MORNING_BONES' ? MORNING_BONES_EVENING_MUSCLE_ROUTINE : [],
                    )
                  }
                  className="aura-input text-xs"
                >
                  <option value="STANDARD">{t('dogs.routineStandard')}</option>
                  <option value="MORNING_BONES">{t('dogs.routineMorningBonesEveningMuscle')}</option>
                </select>
              </div>

              {activeDog.dietStyle === 'MONOPROTEIN' && (
                <div className="mt-2">
                  <select
                    aria-label={t('dogs.monoproteinSourceLabel')}
                    value={activeDog.monoproteinSource ?? 'LAMB'}
                    onChange={(e) =>
                      void handleQuickDietStyleChange(
                        'MONOPROTEIN',
                        e.target.value as AllergenGroupKey,
                        activeDog.mealSlotRoutines ?? [],
                      )
                    }
                    className="aura-input text-xs"
                  >
                    {MONOPROTEIN_CANDIDATES.map((key) => (
                      <option key={key} value={key}>
                        {locale === 'cs' ? ALLERGEN_GROUP_LABELS[key].cs : ALLERGEN_GROUP_LABELS[key].en}
                      </option>
                    ))}
                  </select>
                </div>
              )}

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
                <ShieldAlert size={18} style={{ color: 'var(--safety-forbidden-bg)' }} aria-hidden="true" />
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
                <p className="mb-3 text-xs font-semibold" style={{ color: 'var(--safety-verify-bg)' }}>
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
                    <button
                      type="button"
                      aria-label={t('app.delete')}
                      onClick={() => void repo.deleteDogRestriction(currentUser.id, r.id)}
                      className="inline-flex min-h-[36px] min-w-[36px] cursor-pointer items-center justify-center rounded border-0 bg-transparent"
                      style={{ color: 'var(--safety-forbidden-bg)' }}
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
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
            <p className="mb-3 text-xs font-semibold" style={{ color: 'var(--aura-phthalo)' }}>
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
                    <th className="py-1.5">{t('dogs.colDate')}</th>
                    <th className="py-1.5">{t('dogs.colWeight')}</th>
                    <th className="py-1.5">BCS</th>
                    <th className="py-1.5">{t('dogs.colNotes')}</th>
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
