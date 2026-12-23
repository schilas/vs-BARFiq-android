// We verify that community listing approval never weakens allergen safety rules,
// that genuine 100% single-species items evaluate as SUITABLE, and that every CANNOT_VERIFY
// product maps to a clear, deterministic reason code for the UI.
import { describe, expect, it } from 'vitest';
import {
  SEED_CATALOG_ITEMS,
  SEED_COMPOSITION_VERSIONS,
  SEED_INGREDIENTS,
} from '../../src/data/catalogSeed';
import {
  checkEligibility,
  getCannotVerifyReason,
  type EligibilityCatalogContext,
} from '../../src/domain/eligibilityEngine';
import type { DogRestriction } from '../../src/types/domain';

function buildSeedCtx(): EligibilityCatalogContext {
  return {
    ingredientsById: Object.fromEntries(SEED_INGREDIENTS.map((i) => [i.id, i])),
    catalogItemsById: Object.fromEntries(SEED_CATALOG_ITEMS.map((c) => [c.id, c])),
    compositionVersionsById: Object.fromEntries(SEED_COMPOSITION_VERSIONS.map((v) => [v.id, v])),
    recipeVersionsById: {},
    stockLotsById: {},
  };
}

describe('Commercial catalog CANNOT_VERIFY audit & reason classification', () => {
  const ctx = buildSeedCtx();

  it('keeps genuinely incomplete or unspecified Papa Don / RAK-Brno items as CANNOT_VERIFY with accurate reasons', () => {
    const expectedUnspecified = [
      'cat-imp-100-zelenina-mix',
      'cat-imp-barf-zelenina-mrazena',
      'cat-imp-donuv-perfect-mix',
      'cat-imp-droby-a-orez-nahrubo-salam',
      'cat-imp-droby-a-orez-special',
    ];

    for (const id of expectedUnspecified) {
      const verdict = checkEligibility('CATALOG_ITEM', id, [], ctx);
      expect(verdict.status).toBe('CANNOT_VERIFY');
      expect(verdict.canAutoPlan).toBe(false);
      expect(getCannotVerifyReason(id, verdict, ctx)).toBe('UNSPECIFIED_SPECIES');
    }
  });

  it('classifies generic animal derivatives and missing-ratio mixes distinctly', () => {
    const derivVerdict = checkEligibility('CATALOG_ITEM', 'cat-incomplete-derivatives-can', [], ctx);
    expect(derivVerdict.status).toBe('CANNOT_VERIFY');
    expect(getCannotVerifyReason('cat-incomplete-derivatives-can', derivVerdict, ctx)).toBe(
      'GENERIC_DERIVATIVES',
    );

    const ratioVerdict = checkEligibility('CATALOG_ITEM', 'cat-imp-hovezi-mlete-s-droby', [], ctx);
    expect(ratioVerdict.status).toBe('CANNOT_VERIFY');
    expect(getCannotVerifyReason('cat-imp-hovezi-mlete-s-droby', ratioVerdict, ctx)).toBe(
      'INCOMPLETE_RATIOS',
    );
  });

  it('evaluates 100% single-species Konzerva Zvěřina 100% maso as SUITABLE and enforces VENISON bans', () => {
    const suitableVerdict = checkEligibility('CATALOG_ITEM', 'cat-imp-konzerva-zverina-100', [], ctx);
    expect(suitableVerdict.status).toBe('SUITABLE');
    expect(suitableVerdict.canAutoPlan).toBe(true);
    expect(getCannotVerifyReason('cat-imp-konzerva-zverina-100', suitableVerdict, ctx)).toBeNull();

    const venisonBan: DogRestriction[] = [
      {
        id: 'r-venison',
        dogId: 'dog-1',
        householdId: 'hh-1',
        restrictionType: 'CONFIRMED_ALLERGY',
        targetKind: 'ALLERGEN_GROUP',
        ingredientId: null,
        allergenGroup: 'VENISON',
        notes: 'Allergic to venison',
        createdAt: '2026-12-23T00:00:00Z',
        updatedAt: '2026-12-23T00:00:00Z',
        syncStatus: 'SYNCED',
      },
    ];
    const forbiddenVerdict = checkEligibility(
      'CATALOG_ITEM',
      'cat-imp-konzerva-zverina-100',
      venisonBan,
      ctx,
    );
    expect(forbiddenVerdict.status).toBe('FORBIDDEN');
    expect(forbiddenVerdict.canAutoPlan).toBe(false);
  });

  it('classifies missing composition lines and unmapped ingredients accurately', () => {
    const emptyCtx: EligibilityCatalogContext = {
      ...ctx,
      catalogItemsById: {
        ...ctx.catalogItemsById,
        'cat-empty': {
          ...SEED_CATALOG_ITEMS[0],
          id: 'cat-empty',
          activeCompositionVersionId: 'comp-empty',
          isUnverifiable: false,
        },
        'cat-unmapped': {
          ...SEED_CATALOG_ITEMS[0],
          id: 'cat-unmapped',
          activeCompositionVersionId: 'comp-unmapped',
          isUnverifiable: false,
        },
      },
      compositionVersionsById: {
        ...ctx.compositionVersionsById,
        'comp-empty': {
          ...SEED_COMPOSITION_VERSIONS[0],
          id: 'comp-empty',
          catalogItemId: 'cat-empty',
          isCompositionComplete: true,
          lines: [],
        },
        'comp-unmapped': {
          ...SEED_COMPOSITION_VERSIONS[0],
          id: 'comp-unmapped',
          catalogItemId: 'cat-unmapped',
          isCompositionComplete: true,
          lines: [
            {
              id: 'l-u1',
              ingredientId: null,
              rawLabelText: 'Exotická surovina',
              percentage: 100,
              hasGenericDeclaration: false,
            },
          ],
        },
      },
    };

    const emptyVerdict = checkEligibility('CATALOG_ITEM', 'cat-empty', [], emptyCtx);
    expect(emptyVerdict.status).toBe('CANNOT_VERIFY');
    expect(getCannotVerifyReason('cat-empty', emptyVerdict, emptyCtx)).toBe(
      'MISSING_COMPOSITION_LINES',
    );

    const unmappedVerdict = checkEligibility('CATALOG_ITEM', 'cat-unmapped', [], emptyCtx);
    expect(unmappedVerdict.status).toBe('CANNOT_VERIFY');
    expect(getCannotVerifyReason('cat-unmapped', unmappedVerdict, emptyCtx)).toBe(
      'UNMAPPED_INGREDIENT',
    );
  });
});
