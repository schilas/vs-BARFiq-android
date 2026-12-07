// We draw a hard firewall around optional language helpers: AI models are permitted ONLY for UI translation
// and natural-language text parsing, never for feeding math, safety checks, or menu planning.
import type { Ingredient } from '../types/domain';

export const ALLOWED_LLM_PURPOSES = ['UI_TRANSLATION', 'LANGUAGE_PARSING'] as const;
export type AllowedLlmPurpose = (typeof ALLOWED_LLM_PURPOSES)[number];

export interface BoundedLanguageTaskRequest {
  purpose: string;
  inputText: string;
  targetLocale?: 'cs' | 'en';
}

export type BoundedLanguageAdapter = (request: {
  purpose: AllowedLlmPurpose;
  inputText: string;
  targetLocale?: 'cs' | 'en';
}) => Promise<string>;

export interface ParsedFeedingPhrase {
  rawText: string;
  grams: number | null;
  matchedIngredientId: string | null;
  matchedName: string | null;
  confidence: 'EXACT' | 'PARTIAL' | 'NONE';
}

const ALLOWED_SET = new Set<string>(ALLOWED_LLM_PURPOSES);

// We check the purpose tag like a security checkpoint at the kitchen door before any language request proceeds.
export function assertLlmPurposeAllowed(purpose: string): asserts purpose is AllowedLlmPurpose {
  if (!ALLOWED_SET.has(purpose)) {
    throw new Error(
      `GENAI_BOUNDARY_VIOLATION: "${purpose}" is forbidden. Core math and planning are 100% deterministic; language helpers allow only UI_TRANSLATION or LANGUAGE_PARSING.`,
    );
  }
}

// We strip dangerous script blocks and raw markup tags from untrusted text returned by any external translator.
function sanitizeUntrustedText(rawOutput: string): string {
  return rawOutput
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/[\u2014\u2013]/g, '-')
    .trim();
}

// We wrap any optional translation or phrasing adapter behind our strict purpose gate and output sanitizer.
export async function runBoundedLanguageTask(
  request: BoundedLanguageTaskRequest,
  adapter: BoundedLanguageAdapter,
): Promise<string> {
  assertLlmPurposeAllowed(request.purpose);
  const trimmed = request.inputText.trim();
  if (!trimmed) {
    return '';
  }

  const rawResult = await adapter({
    purpose: request.purpose,
    inputText: trimmed,
    targetLocale: request.targetLocale,
  });

  return sanitizeUntrustedText(rawResult);
}

function normalizeForMatch(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s.,]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// We read everyday owner notes like "250 g hovezi krk" or "0.5 kg salmon fillet" completely offline
// by extracting the weight and matching normalized Czech, English, and alias food names.
export function parseNaturalFeedingPhrase(
  rawText: string,
  ingredients: Ingredient[],
): ParsedFeedingPhrase {
  const normalized = normalizeForMatch(rawText);

  let grams: number | null = null;
  const weightMatch = normalized.match(/(\d+(?:[.,]\d+)?)\s*(kg|g)\b/);
  if (weightMatch) {
    const rawNum = Number(weightMatch[1].replace(',', '.'));
    if (Number.isFinite(rawNum) && rawNum > 0) {
      grams = weightMatch[2] === 'kg' ? Math.round(rawNum * 1000) : Math.round(rawNum);
    }
  }

  const foodQuery = normalized
    .replace(/(\d+(?:[.,]\d+)?)\s*(kg|g)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!foodQuery) {
    return {
      rawText,
      grams,
      matchedIngredientId: null,
      matchedName: null,
      confidence: 'NONE',
    };
  }

  let bestPartial: { ingredient: Ingredient; score: number } | null = null;

  for (const ing of ingredients) {
    const candidates = [ing.nameCs, ing.nameEn, ...ing.aliases].map(normalizeForMatch);
    for (const candidate of candidates) {
      if (!candidate) continue;
      if (candidate === foodQuery || foodQuery.includes(candidate)) {
        return {
          rawText,
          grams,
          matchedIngredientId: ing.id,
          matchedName: ing.nameEn,
          confidence: 'EXACT',
        };
      }
      const queryWords = foodQuery.split(' ').filter((w) => w.length >= 3);
      if (queryWords.length > 0 && queryWords.every((w) => candidate.includes(w))) {
        const score = queryWords.length / Math.max(1, candidate.split(' ').length);
        if (!bestPartial || score > bestPartial.score) {
          bestPartial = { ingredient: ing, score };
        }
      }
    }
  }

  if (bestPartial) {
    return {
      rawText,
      grams,
      matchedIngredientId: bestPartial.ingredient.id,
      matchedName: bestPartial.ingredient.nameEn,
      confidence: 'PARTIAL',
    };
  }

  return {
    rawText,
    grams,
    matchedIngredientId: null,
    matchedName: null,
    confidence: 'NONE',
  };
}
