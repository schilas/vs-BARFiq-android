// We compile a clean, veterinarian-ready PDF dossier summarizing a dog's BARF diet, allergies, and health history.
// Source: https://artskydj.github.io/jsPDF/docs/jsPDF.html
import { jsPDF } from 'jspdf';
import { DOG_BREEDS_BY_ID } from '../data/breeds';
import {
  ALLERGEN_GROUP_LABELS,
  FUNCTIONAL_TAGS_BY_KEY,
  LAYER_1_MICRONUTRIENT_KEYS,
  NUTRIENT_DEFINITIONS_BY_KEY,
} from '../data/nutrients';
import type {
  Dog,
  DogNutritionalTargets,
  DogRestriction,
  HealthEvent,
  LocaleCode,
  WeightRecord,
} from '../types/domain';
import type { FunctionalCoverageReport } from './functionalTracker';
import type { PeriodNutritionBalance } from './nutritionEngine';

export interface VetReportPdfInput {
  dog: Dog;
  targets: DogNutritionalTargets;
  restrictions: DogRestriction[];
  weights: WeightRecord[];
  healthEvents: HealthEvent[];
  periodBalance: PeriodNutritionBalance | null;
  functionalReport: FunctionalCoverageReport | null;
  locale: LocaleCode;
  generatedAtIso?: string;
}

export interface VetReportPdfResult {
  bytes: Uint8Array;
  blob: Blob;
  fileName: string;
}

// Standard embedded PDF fonts use Latin-1 glyphs; we normalize Czech diacritics cleanly for universal PDF reader compatibility.
function toPdfSafeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E]/g, ' ');
}

// We assemble a multi-section clinic report with a mandatory informational disclaimer in the footer.
export function generateVetReportPdf(input: VetReportPdfInput): VetReportPdfResult {
  const {
    dog,
    targets,
    restrictions,
    weights,
    healthEvents,
    periodBalance,
    functionalReport,
    locale,
  } = input;
  const generatedAt = (input.generatedAtIso ?? new Date().toISOString()).slice(0, 10);
  const isCs = locale === 'cs';
  const breed = DOG_BREEDS_BY_ID[dog.breedId];
  const breedLabel = breed ? (isCs ? breed.nameCs : breed.nameEn) : dog.breedId;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  let y = 18;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > 274) {
      doc.addPage();
      y = 18;
    }
  };

  const addHeading = (title: string) => {
    ensureSpace(12);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(10, 94, 78); // AURA Phthalo Green
    doc.text(toPdfSafeText(title), 14, y);
    y += 2;
    doc.setDrawColor(216, 192, 138); // AURA Champagne Gold divider
    doc.setLineWidth(0.5);
    doc.line(14, y, 196, y);
    y += 6;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(7, 27, 30); // AURA Onyx
  };

  const addLine = (text: string) => {
    const wrapped = doc.splitTextToSize(toPdfSafeText(text), 180) as string[];
    // We check remaining vertical page room using the full wrapped line height so multi-line notes never clip off the A4 margin (CQ-10).
    ensureSpace(wrapped.length * 4.8 + 1);
    doc.text(wrapped, 14, y);
    y += wrapped.length * 4.8;
  };

  // Header Banner
  doc.setFillColor(10, 94, 78);
  doc.rect(0, 0, 210, 26, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(240, 237, 228); // AURA Sand
  doc.text(
    toPdfSafeText(isCs ? 'BARFiq - Veterinarni zprava o strave a zdravi' : 'BARFiq - Veterinary Nutrition & Health Report'),
    14,
    12,
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(216, 192, 138);
  doc.text(
    toPdfSafeText(
      `${dog.name} | ${breedLabel} | ${isCs ? 'Vygenerovano' : 'Generated'}: ${generatedAt}`,
    ),
    14,
    20,
  );
  y = 34;

  // Section 1: Dog Profile & Dynamic Targets
  addHeading(isCs ? '1. Profil psa a denni potreby (FEDIAF)' : '1. Dog Profile & Daily Targets (FEDIAF)');
  addLine(
    isCs
      ? `Jmeno: ${dog.name} | Plemeno: ${breedLabel} | Vek: ${targets.ageMonths} mesicu | Kastrace: ${dog.isNeutered ? 'Ano' : 'Ne'}`
      : `Name: ${dog.name} | Breed: ${breedLabel} | Age: ${targets.ageMonths} months | Neutered: ${dog.isNeutered ? 'Yes' : 'No'}`,
  );
  addLine(
    isCs
      ? `Hmotnost: ${dog.currentWeightKg} kg (cil ${dog.targetWeightKg} kg) | BCS: ${dog.bcs}/9 | MCS: ${dog.mcs} | Aktivita: ${dog.activityLevel}`
      : `Weight: ${dog.currentWeightKg} kg (target ${dog.targetWeightKg} kg) | BCS: ${dog.bcs}/9 | MCS: ${dog.mcs} | Activity: ${dog.activityLevel}`,
  );
  addLine(
    isCs
      ? `Doporucena energie (MER): ${targets.merKcal} kcal/den | BARF davka: ${targets.dailyFoodGrams} g/den | Cilovy pomer Ca:P: ${targets.caToPRatioMin}-${targets.caToPRatioMax}:1`
      : `Daily Energy (MER): ${targets.merKcal} kcal/day | BARF Ration: ${targets.dailyFoodGrams} g/day | Target Ca:P: ${targets.caToPRatioMin}-${targets.caToPRatioMax}:1`,
  );
  y += 2;

  // Section 2: Active Allergies & Dietary Restrictions
  addHeading(isCs ? '2. Alergie, intolerance a dietni omezeni' : '2. Allergies, Intolerances & Restrictions');
  if (restrictions.length === 0) {
    addLine(isCs ? 'Zadna zadana omezeni.' : 'No recorded restrictions.');
  } else {
    for (const r of restrictions) {
      const targetName =
        r.targetKind === 'ALLERGEN_GROUP' && r.allergenGroup
          ? isCs
            ? ALLERGEN_GROUP_LABELS[r.allergenGroup].cs
            : ALLERGEN_GROUP_LABELS[r.allergenGroup].en
          : r.ingredientId ?? '';
      addLine(`- [${r.restrictionType}] ${targetName}${r.notes ? ` (${r.notes})` : ''}`);
    }
  }
  y += 2;

  // Section 3: Layer 1 Micronutrients & Layer 2 Functional Bioactives
  addHeading(
    isCs
      ? '3. Bilance mikrozivin (Vrstva 1) a funkcnich latek (Vrstva 2)'
      : '3. Micronutrient Balance (Layer 1) & Functional Bioactives (Layer 2)',
  );
  if (!periodBalance) {
    addLine(
      isCs
        ? 'Za zvolene obdobi nejsou k dispozici zadne zaznamy krmeni.'
        : 'No feeding records available for the selected period.',
    );
  } else {
    addLine(
      isCs
        ? `Obdobi: ${periodBalance.daysCount} dnu | Prumer: ${periodBalance.dailyAverageGrams} g/den | Pomer Ca:P: ${periodBalance.caToPRatio ?? 'nezname'} (${periodBalance.caToPRatioStatus})`
        : `Period: ${periodBalance.daysCount} days | Avg: ${periodBalance.dailyAverageGrams} g/day | Ca:P Ratio: ${periodBalance.caToPRatio ?? 'unknown'} (${periodBalance.caToPRatioStatus})`,
    );
    addLine(
      isCs
        ? `Omega-3 EPA/DHA: EPA ${periodBalance.omega3Breakdown.epaDailyMg ?? 'nezname'} mg/den | DHA ${periodBalance.omega3Breakdown.dhaDailyMg ?? 'nezname'} mg/den | Celkem EPA+DHA ${periodBalance.omega3Breakdown.epaPlusDhaDailyMg ?? 'nezname'} mg/den [${periodBalance.omega3Breakdown.status}]`
        : `Omega-3 EPA/DHA: EPA ${periodBalance.omega3Breakdown.epaDailyMg ?? 'unknown'} mg/day | DHA ${periodBalance.omega3Breakdown.dhaDailyMg ?? 'unknown'} mg/day | Combined EPA+DHA ${periodBalance.omega3Breakdown.epaPlusDhaDailyMg ?? 'unknown'} mg/day [${periodBalance.omega3Breakdown.status}]`,
    );
    for (const key of LAYER_1_MICRONUTRIENT_KEYS) {
      const def = NUTRIENT_DEFINITIONS_BY_KEY[key];
      const evalRow = periodBalance.nutrients[key];
      const unknownText = isCs ? 'nezname' : 'unknown';
      const valDisplay = evalRow.isCompletelyUnknown
        ? unknownText
        : `${evalRow.dailyAverageKnown} ${def.unit}${evalRow.hasUnknownSources ? ` (+ ${unknownText})` : ''}`;
      const targetDisplay = evalRow.targetRecommended !== null ? `${evalRow.targetRecommended} ${def.unit}` : '-';
      addLine(
        `  ${def.symbol} (${isCs ? def.nameCs : def.nameEn}): ${valDisplay} | ${isCs ? 'Cil' : 'Target'}: ${targetDisplay} | [${evalRow.status}]`,
      );
    }
  }

  if (functionalReport) {
    y += 2;
    addLine(
      isCs
        ? `Funkcni latky za poslednich ${functionalReport.windowDays} dnu:`
        : `Functional bioactives over last ${functionalReport.windowDays} days:`,
    );
    for (const g of functionalReport.groups) {
      const tagDef = FUNCTIONAL_TAGS_BY_KEY[g.tag];
      addLine(
        `  - ${isCs ? tagDef.nameCs : tagDef.nameEn}: ${g.servingsInWindow}/${g.recommendedServings}${g.isMissingAlert ? (isCs ? ' [CHYBI]' : ' [MISSING]') : ''}`,
      );
    }
  }
  y += 2;

  // Section 4: Weight History & Expanded Health Journal (Symptoms, Medications w/ Dosages, Vaccinations, Stool/Vet)
  addHeading(isCs ? '4. Historie hmotnosti a zdravotni denik' : '4. Weight History & Health Journal');
  for (const w of weights.slice(0, 12)) {
    addLine(`- ${w.recordedAt.slice(0, 10)}: ${w.weightKg} kg | BCS ${w.bcs}/9 | MCS ${w.mcs}${w.notes ? ` - ${w.notes}` : ''}`);
  }
  if (healthEvents.length === 0) {
    addLine(isCs ? 'Zadne zdravotni zaznamy.' : 'No health events recorded.');
  } else {
    const symptoms = healthEvents.filter((e) => e.eventType === 'SYMPTOM');
    const medications = healthEvents.filter((e) => e.eventType === 'MEDICATION');
    const vaccinations = healthEvents.filter((e) => e.eventType === 'VACCINATION');
    const otherEvents = healthEvents.filter(
      (e) => e.eventType === 'STOOL' || e.eventType === 'VET_VISIT',
    );

    if (symptoms.length > 0) {
      y += 1.5;
      addLine(isCs ? 'Priznaky:' : 'Symptoms:');
      for (const ev of symptoms.slice(0, 15)) {
        const sevPart = ev.severity !== null ? ` | ${isCs ? 'Zavaznost' : 'Severity'} ${ev.severity}/5` : '';
        addLine(`  - ${ev.occurredAt.slice(0, 10)} ${ev.title}${sevPart}${ev.notes ? `: ${ev.notes}` : ''}`);
      }
    }

    if (medications.length > 0) {
      y += 1.5;
      addLine(isCs ? 'Leky a davkovani:' : 'Medications & Dosages:');
      for (const ev of medications.slice(0, 15)) {
        const dosePart = ev.medicationDosage ? ` | ${isCs ? 'Davka' : 'Dosage'}: ${ev.medicationDosage}` : '';
        const freqPart = ev.medicationFrequency ? ` (${ev.medicationFrequency})` : '';
        addLine(`  - ${ev.occurredAt.slice(0, 10)} ${ev.title}${dosePart}${freqPart}${ev.notes ? `: ${ev.notes}` : ''}`);
      }
    }

    if (vaccinations.length > 0) {
      y += 1.5;
      addLine(isCs ? 'Ockovani:' : 'Vaccinations:');
      for (const ev of vaccinations.slice(0, 15)) {
        const batchPart = ev.vaccineBatch ? ` | ${isCs ? 'Sarze' : 'Batch'}: ${ev.vaccineBatch}` : '';
        const duePart = ev.nextDueDate ? ` | ${isCs ? 'Pristi preockovani' : 'Next due'}: ${ev.nextDueDate}` : '';
        addLine(`  - ${ev.occurredAt.slice(0, 10)} ${ev.title}${batchPart}${duePart}${ev.notes ? `: ${ev.notes}` : ''}`);
      }
    }

    if (otherEvents.length > 0) {
      y += 1.5;
      addLine(isCs ? 'Stolice a veterinarni navstevy:' : 'Stool & Veterinary Visits:');
      for (const ev of otherEvents.slice(0, 15)) {
        const stoolPart = ev.stoolScore !== null ? ` | ${isCs ? 'Stolice' : 'Stool'} ${ev.stoolScore}/7` : '';
        addLine(`  - ${ev.occurredAt.slice(0, 10)} [${ev.eventType}] ${ev.title}${stoolPart}${ev.notes ? `: ${ev.notes}` : ''}`);
      }
    }
  }

  // Mandatory Liability Disclaimer Footer
  ensureSpace(16);
  y += 4;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8);
  doc.setTextColor(90, 95, 95);
  const disclaimer = isCs
    ? 'Upozorneni: BARFiq slouzi vyhradne jako orientacni a evidencni pomucka. Tento report nenahrazuje odbornou veterinarni diagnostiku ani lecbu.'
    : 'Disclaimer: BARFiq is an informational tracking aid only and does not replace professional veterinary diagnosis or medical care.';
  doc.text(doc.splitTextToSize(toPdfSafeText(disclaimer), 180) as string[], 14, y);

  const arrayBuffer = doc.output('arraybuffer');
  const bytes = new Uint8Array(arrayBuffer);
  const blob = new Blob([bytes], { type: 'application/pdf' });
  const safeName = toPdfSafeText(dog.name).replace(/[^a-zA-Z0-9_-]/g, '_') || 'pes';

  return {
    bytes,
    blob,
    fileName: `BARFiq_VetReport_${safeName}_${generatedAt}.pdf`,
  };
}
