// We verify mandatory <=1200px client-side image compression (DoD #7) and veterinary PDF export generation.
import { describe, expect, it } from 'vitest';
import { calculateDogNutritionalNeeds } from '../../src/domain/dogNeeds';
import { evaluateFunctionalCoverage } from '../../src/domain/functionalTracker';
import { evaluateRollingWindowNutrition } from '../../src/domain/nutritionEngine';
import { generateVetReportPdf } from '../../src/domain/vetReportPdf';
import {
  calculateTargetDimensions,
  compressImageFile,
  validateImageFile,
} from '../../src/lib/imageCompression';
import type { Dog, DogRestriction, HealthEvent, WeightRecord } from '../../src/types/domain';

describe('imageCompression client-side optimization (DoD #7)', () => {
  it('scales large landscape and portrait dimensions down to max 1200px while keeping small images intact', () => {
    expect(calculateTargetDimensions(3000, 2000, 1200)).toEqual({ width: 1200, height: 800 });
    expect(calculateTargetDimensions(1600, 3200, 1200)).toEqual({ width: 600, height: 1200 });
    expect(calculateTargetDimensions(800, 600, 1200)).toEqual({ width: 800, height: 600 });
  });

  it('rejects disallowed MIME types and compresses valid images via injected canvas adapter', async () => {
    const badFile = new File(['hello'], 'script.svg', { type: 'image/svg+xml' });
    expect(() => validateImageFile(badFile)).toThrow();

    const rawBytes = new Uint8Array(4096).fill(42);
    const photo = new File([rawBytes], 'etiketa.png', { type: 'image/png' });

    const compressed = await compressImageFile(photo, {
      maxDimensionPx: 1200,
      quality: 0.8,
      adapter: {
        loadDimensions: async () => ({ width: 2400, height: 1800, source: {} }),
        renderCompressedBlob: async (_source, width, height, mimeType) => {
          expect(width).toBe(1200);
          expect(height).toBe(900);
          return new Blob([new Uint8Array(600)], { type: mimeType });
        },
      },
    });

    expect(compressed.width).toBe(1200);
    expect(compressed.height).toBe(900);
    expect(['image/webp', 'image/jpeg']).toContain(compressed.mimeType);
    expect(compressed.compressedBytes).toBeLessThan(compressed.originalBytes);
  });
});

describe('vetReportPdf generator', () => {
  it('produces a valid PDF document containing dog metadata, restrictions, and health records', () => {
    const dog: Dog = {
      id: 'dog-pdf',
      householdId: 'hh-1',
      name: 'Baryk',
      breedId: 'breed-labrador',
      sex: 'MALE',
      birthDate: '2022-04-10',
      isNeutered: true,
      photoDataUrl: null,
      photoStoragePath: null,
      currentWeightKg: 31,
      targetWeightKg: 30,
      lifeStage: 'ADULT',
      activityLevel: 'NORMAL',
      bcs: 5,
      mcs: 'NORMAL',
      mealsPerDay: 2,
      isActive: true,
      createdAt: '2026-12-01T00:00:00Z',
      updatedAt: '2026-12-01T00:00:00Z',
      version: 1,
      syncStatus: 'SYNCED',
    };
    const targets = calculateDogNutritionalNeeds(dog, '2026-12-02');
    const restrictions: DogRestriction[] = [
      {
        id: 'r1',
        dogId: dog.id,
        householdId: dog.householdId,
        restrictionType: 'CONFIRMED_ALLERGY',
        targetKind: 'ALLERGEN_GROUP',
        ingredientId: null,
        allergenGroup: 'POULTRY',
        notes: 'Svedeni usi',
        createdAt: '2026-12-01T00:00:00Z',
        updatedAt: '2026-12-01T00:00:00Z',
        syncStatus: 'SYNCED',
      },
    ];
    const weights: WeightRecord[] = [
      {
        id: 'w1',
        householdId: dog.householdId,
        dogId: dog.id,
        recordedAt: '2026-12-01T08:00:00Z',
        weightKg: 31,
        bcs: 5,
        mcs: 'NORMAL',
        notes: 'Stabilni kondice',
        syncStatus: 'SYNCED',
      },
    ];
    const events: HealthEvent[] = [
      {
        id: 'h1',
        householdId: dog.householdId,
        dogId: dog.id,
        eventType: 'STOOL',
        occurredAt: '2026-12-01T18:00:00Z',
        title: 'Idealni stolice',
        stoolScore: 2,
        severity: null,
        notes: 'Pevna bez hlenu',
        attachmentDataUrl: null,
        attachmentStoragePath: null,
        syncStatus: 'SYNCED',
      },
      {
        id: 'h2',
        householdId: dog.householdId,
        dogId: dog.id,
        eventType: 'SYMPTOM',
        occurredAt: '2026-12-02T09:00:00Z',
        title: 'Svedeni usniho boltce',
        stoolScore: null,
        severity: 4,
        notes: 'Po nahodnem pozreni drubeziho pamlsku',
        attachmentDataUrl: null,
        attachmentStoragePath: null,
        syncStatus: 'SYNCED',
      },
      {
        id: 'h3',
        householdId: dog.householdId,
        dogId: dog.id,
        eventType: 'MEDICATION',
        occurredAt: '2026-12-02T10:00:00Z',
        title: 'Apoquel',
        stoolScore: null,
        severity: null,
        medicationDosage: '16 mg',
        medicationFrequency: '1x denne',
        notes: 'Podavano s jidlem',
        attachmentDataUrl: null,
        attachmentStoragePath: null,
        syncStatus: 'SYNCED',
      },
      {
        id: 'h4',
        householdId: dog.householdId,
        dogId: dog.id,
        eventType: 'VACCINATION',
        occurredAt: '2026-11-15T14:00:00Z',
        title: 'Nobivac Rabies',
        stoolScore: null,
        severity: null,
        vaccineBatch: 'RAB-2026-99',
        nextDueDate: '2027-11-15',
        notes: 'Bez reakce',
        attachmentDataUrl: null,
        attachmentStoragePath: null,
        syncStatus: 'SYNCED',
      },
    ];

    const pdfResult = generateVetReportPdf({
      dog,
      targets,
      restrictions,
      weights,
      healthEvents: events,
      periodBalance: null,
      functionalReport: null,
      locale: 'cs',
      generatedAtIso: '2026-12-02T12:00:00Z',
    });

    const header = new TextDecoder().decode(pdfResult.bytes.slice(0, 5));
    expect(header).toBe('%PDF-');
    expect(pdfResult.bytes.byteLength).toBeGreaterThan(800);
    expect(pdfResult.fileName).toContain('Baryk');

    // Verify symptoms, medication dosage/frequency, and vaccination batch/next-due date are exported into the vet PDF!
    const rawPdfText = new TextDecoder('latin1').decode(pdfResult.bytes);
    expect(rawPdfText).toContain('Apoquel');
    expect(rawPdfText).toContain('16 mg');
    expect(rawPdfText).toContain('1x denne');
    expect(rawPdfText).toContain('Nobivac Rabies');
    expect(rawPdfText).toContain('RAB-2026-99');
    expect(rawPdfText).toContain('2027-11-15');
    expect(rawPdfText).toContain('Svedeni usniho boltce');
    expect(rawPdfText).toContain('4/5');

    // Also verify English locale with populated periodBalance & functionalReport payloads (TEST-7).
    const populatedBalance = evaluateRollingWindowNutrition([], targets, 14).balance;
    const populatedFunctional = evaluateFunctionalCoverage([], 14);
    const enPdf = generateVetReportPdf({
      dog,
      targets,
      restrictions,
      weights,
      healthEvents: events,
      periodBalance: populatedBalance,
      functionalReport: populatedFunctional,
      locale: 'en',
      generatedAtIso: '2026-12-02T12:00:00Z',
    });
    expect(new TextDecoder().decode(enPdf.bytes.slice(0, 5))).toBe('%PDF-');
    expect(enPdf.bytes.byteLength).toBeGreaterThan(800);
  });
});
