# Spec: BARFiq Deterministic Raw Dog Food Planner (Web, PWA & Android)

## Objective

Build **BARFiq** (v2.0), a 100% free, strictly deterministic (zero generative AI) raw dog food (BARF) diary, two-layer nutrition analyzer, recursive safety verifier, offline-first stock & batch manager, weekly meal planner, health journal with veterinary PDF export, and community catalog across responsive Web, installable PWA, and Capacitor Android.

## Tech Stack

- **UI & Build**: React 19, TypeScript 5.8, Vite 6, Tailwind CSS 4 (`@tailwindcss/vite`), Lucide React SVG icons, self-hosted `@fontsource/space-grotesk` and `@fontsource/inter`.
- **PWA & Android**: `vite-plugin-pwa` (Workbox offline cache & Web App Manifest) and Capacitor (`@capacitor/core`, `@capacitor/cli`, `@capacitor/android`, `@capacitor/local-notifications`, `@capacitor/filesystem`, `@capacitor/share`).
- **Offline Storage**: IndexedDB via Dexie.js 4 (`dexie`, `dexie-react-hooks`) as the local single source of truth with idempotent sync queue and 90-day rolling log cache.
- **Cloud Backend**: Supabase (`@supabase/supabase-js` + PostgreSQL 17 SQL migrations in `supabase/migrations/` with strict Row-Level Security, Email/Password + Google OAuth, and Storage with mandatory client-side compression).
- **Localization**: `i18next` + `react-i18next` (`cs` default, `en` complete parity).
- **Validation & Exports**: `zod` at all form/input boundaries, `jspdf` for downloadable veterinary PDF reports.
- **Testing**: Vitest, React Testing Library, `fake-indexeddb`, `@electric-sql/pglite` (real PostgreSQL WASM verification for Supabase migrations).

## Commands

```powershell
# Install dependencies
npm install

# Run full automated test suite (domain, Dexie offline/idempotency, PGlite SQL, i18n, UI flows)
npm test

# Type check
npx tsc --noEmit

# Lint
npm run lint

# Build production web + PWA bundle
npm run build

# Sync compiled web assets to native Capacitor Android project
npx cap sync android
```

## Project Structure

- `src/types/` — Shared strict TypeScript contracts and discriminated unions.
- `src/data/` — Reference dog breed catalog (35+ breeds), FEDIAF micronutrient definitions, functional tags, and USDA-grounded raw BARF ingredient catalog.
- `src/domain/` — 100% pure, deterministic business engines (zero UI/DB side effects).
- `src/db/` — Dexie.js 4 offline database, repositories, idempotent stock ledger, and 90-day rolling sync/pruning engine.
- `src/lib/` — Mandatory client-side image compression (`<= 1200px` WebP/JPEG) and Supabase client adapter.
- `src/i18n/` — Czech (`cs`) and English (`en`) translation catalogs.
- `src/components/` & `src/features/` — AURA-branded (Light & Dark) Hick's Law UI views.
- `supabase/` — Production PostgreSQL schema migrations, RLS policies, RPCs, storage policies, and reference seed SQL.
- `android/` — Generated and synced Capacitor native Android wrapper.
- `tests/` — Vitest unit, database, compression, i18n, and UI integration test suites.
- `documentation/` — Diataxis Confluence-compatible `user_documentation.md` and `technical_documentation.md`.

## Code Style

- Strict TypeScript (`strict: true`, no `any`, explicit discriminated unions).
- Plain-English analogy-driven rationale comments (`elif-comments`) avoiding technical jargon in comments, plus official documentation `Source:` citations on framework boundaries.
- Zero em-dashes (`—`), zero en-dashes (`–`), and zero emoji icons anywhere in visible UI copy or components.

```typescript
// We want to stop a dog from ever getting a hidden food trigger inside a meal mix.
// Before we approve any food item, we inspect each piece inside it like checking every ingredient on a recipe card.
export function checkEligibility(target: EligibilityTarget, restrictions: DogRestriction[]): EligibilityResult {
  // ...
}
```

## Testing Strategy

- **TDD (Red -> Green -> Refactor)** for every domain calculator, eligibility rule, nutrition aggregator, planner, offline repository, SQL migration, and compression helper.
- **Unit tests (`tests/domain/`, `tests/lib/`)**: Pure deterministic verification of all 8 PRP v2.0 Definition of Done acceptance criteria.
- **Database tests (`tests/db/`)**: `fake-indexeddb` tests for offline idempotent stock deduction and 90-day pruning; `@electric-sql/pglite` tests running actual `supabase/migrations/*.sql` against PostgreSQL 17.
- **UI integration tests (`tests/ui/`)**: End-to-end React Testing Library verification of legal waiver gate, allergy blocking, auto-planning, feeding log, and community verification.

## Boundaries

- **Always**: Validate inputs with Zod at boundaries; preserve `null` as `"unknown"` (never `0`); enforce `CANNOT_VERIFY` exclusion in auto-plans; run tests & typecheck before commits; keep `IMPLEMENTATION_PLAN.md` and `CONTINUITY.md` updated.
- **Ask first**: Creating billable cloud Supabase projects or mutating unrelated existing Supabase projects (`ChronicleCodex`, `GarageFlow`, `ObsidianGrimoire`); force-pushing or destructive resets.
- **Never**: Commit `.env` secrets or `service_role` keys; use generative AI in nutrition/planning decisions; silently coerce unknown micronutrients to zero; double-deduct stock on offline sync retries.

## Success Criteria (PRP v2.0 Definition of Done)

1. User cannot plan or log feedings before accepting the versioned liability waiver consent saved to DB.
2. Changing a dog's age, weight, life stage, BCS/MCS, or activity immediately recalculates target energy and micronutrient ranges.
3. Auto-generated plans, optimized plans, and auto-generated shopping lists NEVER include `FORBIDDEN` allergens or `CANNOT_VERIFY` (incomplete composition) items.
4. Adding or editing a dog restriction immediately flags conflicting future meal plans as `NEEDS_REVIEW` without altering historical `feeding_snapshots`.
5. Nutrition dashboard displays both Layer 1 micronutrient balances (`unknown` preserved) and Layer 2 functional bioactives frequency/alerts.
6. New community products publish immediately with `PENDING_REVIEW` badge and auto-promote to `VERIFIED` after 3 independent user confirmations or Admin approval.
7. Uploaded dog/label/vet photos are compressed client-side (`<= 1200px` WebP/JPEG) before storage/upload.
8. Offline feeding logs synchronize with idempotent operation keys without double-deducting freezer/fridge stock.

## BARFiq v2.2 Delta Capabilities

1. **Inventory-Driven Planning:** Deterministic Two-Phase Primal Simplex + Branch-and-Bound ILP solver (`src/domain/ilpSolver.ts`) enforcing `Allocation(item) <= AvailableStock(item)` with real-time `stockReservations` locks (Dexie v2 + PostgreSQL `reserve_stock_for_plan`).
2. **Retrospective Shopping Engine:** Deterministic 30-60d immutable snapshot audit (`src/domain/retrospectiveShopping.ts`) identifying `Ca:P`, `Zn`, `Cu`, `EPA/DHA` deficits and `>60%` protein overexposures, outputting allergen-safe retail-pack-rounded corrective shopping lists.
3. **Intelligent Rotation:** Deterministic 1-5 day recency penalty weights (`src/domain/rotationEngine.ts`) across ingredients and animal protein groups.
4. **Diet Styles & Routines:** `BARF_CLASSIC`, `PREY_80_10_10` (0% plant), `MONOPROTEIN`, and custom `MealSlotRoutine` distribution (e.g., Morning=Bones, Evening=Muscle).
5. **Granular Nutrition:** Rolling `1/7/14/30/60`-day `Ca:P` and exact marine `EPA`/`DHA` breakdowns (`epa_mg`, `dha_mg`).
6. **Data Immutability:** Runtime Dexie hooks and PostgreSQL `BEFORE UPDATE` triggers protecting `feeding_snapshots`, `dog_profile_versions`, `recipe_versions`, and `product_composition_versions`; frozen snapshot reads across UI and PDF exports.
7. **Expanded Health Tracking:** Symptom severity (`1-5`), medication dosage & frequency, and vaccination batch & next due date included in structured Veterinary PDF exports (`src/domain/vetReportPdf.ts`).
8. **Community Safety Filtering:** `evaluateCommunityRecipeSafety` hides unsafe recipes by default and locks revealed recipes behind severe warnings requiring explicit risk acknowledgment before unlock/save.
9. **Localization & GenAI Bounds:** `react-i18next` full CZ/EN parity (zero em/en-dashes, zero emojis) and strict `src/lib/i18nLanguageParser.ts` boundary ensuring LLMs are permitted ONLY for `UI_TRANSLATION` and `LANGUAGE_PARSING`, verified by static & determinism tests (`tests/domain/determinismAndGenAiBounds.test.ts`).
