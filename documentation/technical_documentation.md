# BARFiq Technical Documentation

This document provides the technical reference, deterministic nutrition and safety specifications, offline-first persistence design, Supabase PostgreSQL schema details, and Web/PWA/Android build pipeline for BARFiq v2.2. For high-level system context, C4 diagrams, runtime sequence flows, ADRs, and risk analysis, see `documentation/architecture_documentation.md`.

## System Architecture

BARFiq is a strictly deterministic client-first application packaged for Web, Installable PWA (Workbox), and native Android via Capacitor. Core math, safety checks, ILP inventory allocation, rotation scoring, and retrospective auditing execute 100% deterministically with zero generative AI; optional LLM helpers (`src/lib/i18nLanguageParser.ts`) are strictly bounded to `UI_TRANSLATION` and `LANGUAGE_PARSING` only.

### Technology Stack

| Layer | Technology | Notes |
| :--- | :--- | :--- |
| UI Framework | React 19, TypeScript 5.9, Vite 7, Tailwind CSS v4 | Strict TypeScript (`strict: true`, `noUnusedLocals`) |
| Design System | AURA Brand Tokens (`src/styles/tokens.css`) | Phthalo Green (`#0A5E4E`), Champagne Gold (`#D8C08A`), Forest Depth (`#093B33`), Sand (`#F0EDE4`), Onyx (`#071B1E`); `Space Grotesk` + `Inter` via `@fontsource` |
| Localization | `i18next` + `react-i18next` | Czech (`cs`) default, English (`en`) full recursive key parity |
| Offline Storage | IndexedDB + Dexie.js 4 (`dexie`, `dexie-react-hooks`) | Local single source of truth with unique idempotency keys |
| Cloud Backend | Supabase (`@supabase/supabase-js` v2) | PostgreSQL 17 with RLS, Auth (Email/Password + Google OAuth), Storage |
| Validation & Export | Zod v4, jsPDF v3, Lucide React | Schema validation, deterministic vet PDF export, SVG-only icons |
| Mobile Packaging | `vite-plugin-pwa`, Capacitor 7 Android | Native plugins: `@capacitor/filesystem`, `@capacitor/local-notifications`, `@capacitor/share` |
| Verification | Vitest, React Testing Library, `fake-indexeddb`, `@electric-sql/pglite` | Unit, UI end-to-end, and real Postgres 17 WASM SQL migration tests |

### Directory Structure

```text
src/
  components/
    layout/AppShell.tsx           # 5-destination responsive nav + dog/sync/lang/theme bar
    ui/                           # SafetyBadge, SearchableSelect, CompressedPhotoInput
  context/AppContext.tsx          # Active user, consent guard, household, active dog, sync
  data/                           # Breeds (37), Layer 1/2 nutrient specs (35/8), 78 raw staples, 69 commercial items
  db/
    barfiqDb.ts                   # Dexie 4 schema (v2), indexes & immutability hooks
    repositories.ts               # Offline-first repositories + consent & role enforcement
    syncEngine.ts                 # Idempotent sync queue flush + 90-day synced log pruner
  domain/
    dogNeeds.ts                   # Deterministic FEDIAF MER, BARF Classic / PREY 80/10/10 / Monoprotein targets
    eligibilityEngine.ts          # Recursive allergen/intolerance, CANNOT_VERIFY, & community safety gate
    ilpSolver.ts                  # Deterministic Two-Phase Primal Simplex + Branch-and-Bound ILP stock allocator
    rotationEngine.ts             # Deterministic 1-5 day ingredient & animal-protein variety penalty scorer
    retrospectiveShopping.ts      # 30-60d immutable snapshot audit & retail-pack-rounded corrective shopping
    nutritionEngine.ts            # Layer 1 exact micronutrient & rolling EPA/DHA + Ca:P engine (null = unknown)
    functionalTracker.ts          # Layer 2 bioactive frequency tracker & missing-group alerts
    recipeBatching.ts             # Recipe yield/portion math, FEFO sort, expiry/low-stock alerts
    mealPlanner.ts                # Deterministic ILP/rotation auto-planner, custom meal slots, optimizer, shopping list
    vetReportPdf.ts               # Deterministic jsPDF veterinary report (symptoms, med dosages, vaccinations, EPA/DHA)
  features/                       # auth, diary, planner, stock, dogs, catalog views
  i18n/                           # cs.json, en.json, i18next bootstrap (100% key parity)
  lib/                            # imageCompression.ts (<=1200px), supabaseClient.ts, i18nLanguageParser.ts
  styles/tokens.css               # AURA Light/Dark CSS custom properties
  types/domain.ts                 # Strict TypeScript domain contracts
  validation/schemas.ts           # Zod boundary validation schemas
scripts/
  generate-catalog-seed.ts        # Deterministic generator for idempotent supabase/seed.sql
supabase/
  config.toml
  migrations/
    20261202000001_barfiq_schema.sql
    20261202000002_catalog_nutrients_extension.sql
    20261207000001_v22_delta.sql
  seed.sql
android/                          # Synced Capacitor 7 native Android project
```

## Core Deterministic Engines

### Dynamic Dog Nutritional Needs (`src/domain/dogNeeds.ts`)

1. Computes Resting Energy Requirement: `RER = 70 * (weightKg ^ 0.75)`.
2. Applies deterministic FEDIAF multipliers for life stage (`PUPPY_GROWING` scaled by breed size maturity curve, `YOUNG_ADULT`, `ADULT`, `SENIOR`, `PREGNANT_LACTATING`), neutered status, activity level (`LOW`, `NORMAL`, `HIGH`, `WORKING_SPORT`), BCS adjustment (1-9), and MCS adjustment.
3. Outputs daily energy (`merKcal`), total raw food weight (`dailyFoodGrams`), BARF category targets (supporting `BARF_CLASSIC` 70/12/10/8, `PREY_80_10_10` 80/10/5/5 with 0% plant, and `MONOPROTEIN` single-animal-source filtering), Ca:P ratio bounds (`1.1-1.6` adult, tighter `1.15-1.5` for growing puppies), and all 35 Layer 1 FEDIAF micronutrient targets including `epa_mg` and `dha_mg`.

### Inventory-Driven ILP Solver & Intelligent Rotation (`src/domain/ilpSolver.ts`, `src/domain/rotationEngine.ts`, `src/domain/mealPlanner.ts`)

- **Two-Phase Primal Simplex + Branch-and-Bound ILP (`solveIntegerLinearProgram` / `solveInventoryAllocation`):** Pure TypeScript linear and integer solver with Bland's anti-cycling rule enforcing hard inventory constraints `Allocation(item) <= AvailableStock(item)` against unreserved stock (`remainingGrams - activeReservations`).
- **Strict Stock-Only & Diet-Style Invariants (`buildEligibleStockPool`, `stockLotMatchesDogDietStyle`, `getEligibleSwapCandidates`):** Every auto-planned, optimized, manual, and swap-candidate meal line must map to an active-household `stockLot` with `remainingGrams > 0`, `unreservedGrams > 0`, `expiresAt >= meal.plannedDate`, `checkEligibility.canAutoPlan === true`, and recursive `PREY_80_10_10` / `MONOPROTEIN` compliance across `INGREDIENT`, `CATALOG_ITEM`, and `RECIPE_VERSION` lots.
- **Real-Time Stock Reservation Locks & Plan Mutations:** Dexie v2 `stockReservations` store and PostgreSQL `public.stock_reservations` + `reserve_stock_for_plan` (`SELECT ... FOR UPDATE`) prevent double-booking across concurrent plans and dogs (`STOCK_RESERVATION_CONFLICT`). `BarfiqRepository.deletePlannedDay`, `deleteMealPlan`, and `updatePlannedMealItem` atomically release/swap `ACTIVE` reservations and enqueue ordered offline sync mutations while preserving `CONSUMED` records and immutable `feedingSnapshots`. Logging a stocked meal automatically marks matching reservation locks `CONSUMED`.
- **1-5 Day Intelligent Rotation (`buildRotationPenalties`):** Scores recently fed ingredients (`6..1` decay) and animal protein groups (`3.5..0.6` decay) from immutable `FeedingSnapshot` history and earlier planned days to force diet variety deterministically.
- **Custom Meal Slot Routines:** Distributes daily gram targets across user-defined `MealSlotRoutine` definitions (for example Morning = Raw Meaty Bones, Evening = Muscle Meat & Organs).

### Retrospective Shopping Engine (`src/domain/retrospectiveShopping.ts`)

- `auditFeedingHistory` inspects immutable `FeedingSnapshot` logs over 30-60 day windows to flag `CA_P_RATIO`, `ZINC`, `COPPER`, `EPA_DHA`, `PROTEIN`, and `FAT` deficits plus single-protein overexposures exceeding `60%` of animal protein grams.
- `generateCorrectiveShoppingList` selects allergen-safe, non-overexposed corrective staples, subtracts unreserved suitable stock, and rounds purchase quantities up to retail pack sizes (`500 g` meat/bone, `250 g` organ/fish/oil/veg/fruit/dairy, `100 g` supplement).

### Recursive Safety Engine (`src/domain/eligibilityEngine.ts`)

`checkEligibility(refKind, refId, restrictions, ctx)` recursively walks:

- `STOCK_LOT` -> underlying `INGREDIENT`, `CATALOG_ITEM`, or `RECIPE_VERSION`
- `RECIPE_VERSION` -> every `RecipeLine` (including nested sub-recipes with cycle guards)
- `CATALOG_ITEM` -> active `ProductCompositionVersion` lines

Hard rules enforced across the engine:

1. **Allergen & Intolerance Blocking (`FORBIDDEN`):** Matches exact ingredient IDs, aliases, and parent allergen groups (17 groups including `POULTRY`, `BEEF`, `PORK`, `LAMB`, `VENISON`, `RABBIT`, `OSTRICH`, `FISH`, `DAIRY`, `EGG`, `GRAINS`, `SOY`, `LEGUMES`).
2. **Incomplete Composition Wall (`CANNOT_VERIFY`):** Triggered whenever `item.isUnverifiable === true`, `isCompositionComplete === false`, a commercial product has zero lines, an unmapped line lacks an ingredient reference, or label text contains generic derivative keywords (`živočišné deriváty`, `vedlejší produkty`, `animal derivatives`, `meat by-products`).
3. **Worst-Case Precedence:** `FORBIDDEN` > `CANNOT_VERIFY` > `PREFERENCE_ONLY` > `SUITABLE`.
4. **Hard Auto-Plan Exclusion:** `canAutoPlan` is `true` only for `SUITABLE` and `PREFERENCE_ONLY`. Neither `FORBIDDEN` nor `CANNOT_VERIFY` can ever enter `generateWeeklyPlan`, `optimizeMealPlan`, or `generateShoppingListFromPlan`.
5. **Plan Re-Evaluation:** `evaluatePlansAfterRestrictionChange` flags future `meal_plans` (`NEEDS_REVIEW`) and specific `planned_meals` whenever restrictions change, without mutating historical `feeding_snapshots`.
6. **Community Recipe Safety Gate:** `evaluateCommunityRecipeSafety` classifies community recipes as `SAFE`, `PREFERENCE_WARN`, or `SEVERE_LOCK`; unsafe recipes are dynamically hidden by default in `CatalogAndHouseholdView` and locked behind explicit risk-acknowledgment warnings when revealed.

### Two-Layer Nutrition System

- **Layer 1 (`src/domain/nutritionEngine.ts`):** Aggregates known quantitative values across 35 nutrients (including exact marine `epa_mg` and `dha_mg` where plant ALA is strictly `0` EPA/DHA). `evaluateRollingWindowNutrition` computes rolling `1/7/14/21/30/60`-day averages, `Ca:P` ratios, and `omega3Breakdown` (`epaDailyMg`, `dhaDailyMg`, `epaPlusDhaDailyMg`, `epaToDhaRatio`) strictly from frozen immutable snapshots (`snapshotToMealNutritionSummary`). Missing values remain strictly `null` (`unknown`).
- **Layer 2 (`src/domain/functionalTracker.ts`):** Counts servings of 8 bioactive functional tags (`ANTIOXIDANTS`, `PROBIOTICS`, `JOINT_COLLAGEN`, `SOLUBLE_FIBER`, `INSOLUBLE_FIBER`, `PREBIOTIC_FIBER`, `DIGESTIVE_ENZYMES`, `OMEGA_MARINE`) across configurable rolling windows and emits alerts for missing groups.

### Localization & GenAI Boundary Guard (`src/lib/i18nLanguageParser.ts`)

- `assertLlmPurposeAllowed` and `runBoundedLanguageTask` enforce a hard runtime firewall allowing optional LLM adapters ONLY for `UI_TRANSLATION` and `LANGUAGE_PARSING` (with OWASP LLM05 HTML/script sanitization) while throwing `GENAI_BOUNDARY_VIOLATION` for any nutrition/planning task.
- `tests/domain/determinismAndGenAiBounds.test.ts` statically scans `src/domain/*.ts` to guarantee zero LLM SDK imports, zero `fetch`/`XMLHttpRequest`, and zero `Math.random`, and verifies bitwise-identical outputs across repeated ILP plans and retrospective audits.

## Offline-First Persistence and Cloud Sync

### Dexie.js 4 Vault and Idempotency (`src/db/`)

- `BarfiqRepository` blocks dog, plan, stock, and feeding mutations until `user_legal_consents` contains an acceptance matching `LEGAL_CONSENT_VERSION = '2026-10-v2.0'`.
- Dexie `version(2)` adds `stockReservations` (`&id, &lockToken, householdId, stockLotId, mealPlanId, dogId, status`) and runtime `'updating'` immutability hooks (`IMMUTABLE_ENTITY`) on `feedingSnapshots`, `dogProfileVersions`, `recipeVersions`, and `productCompositionVersions` (permitting only `syncStatus` updates).
- `logFeedingEvent` executes inside a single Dexie read-write transaction that writes `feeding_events`, an immutable `feeding_snapshots` record (freezing `caToPRatio`, `proteinGramsByGroup`, and `entityVersionRefs`), a `stock_transactions` entry keyed by unique `idempotencyKey`, decrements `stock_lots`, consumes matching `stockReservations`, and enqueues a `syncQueue` item. Replaying the same `clientOperationId` returns the existing record with zero duplicate stock deductions.
- `pruneHistoricalLocalCache` removes local `SYNCED` `feeding_events`, `feeding_snapshots`, `weight_records`, and `health_events` older than 90 days while preserving all `PENDING_UPLOAD` entries, active dogs, and current stock.
- `src/db/syncEngine.ts` (`serializePayloadForPostgres`, `createSupabaseSyncTransport`, `flushSyncQueue`) deterministically converts camelCase Dexie records to snake_case PostgreSQL columns (mapping JSONB `*_json` fields and stripping local-only cache fields), dispatches `reserve_stock_for_plan`, `release_plan_reservations`, and `apply_feeding_with_stock_deduction` RPCs, updates `stock_reservations` status/grams by unique `lock_token` (avoiding server-UUID conflicts), and marks uploaded local Dexie records `syncStatus = 'SYNCED'` so 90-day pruning works cleanly.
- `src/db/repositories.ts` (`adjustStockLotGrams`, `removeStockLot`) executes manual gram deductions and full-lot zero-outs inside a single atomic Dexie RW transaction (`stockLots`, `stockTransactions`, `stockReservations`, `mealPlans`, `plannedMeals`, `syncQueue`) with `StockAdjustmentInputSchema` validation, idempotent `ADJUSTMENT` transactions, excess `ACTIVE` reservation release, future `NEEDS_REVIEW` plan flagging, and full preservation of historical `feedingSnapshots` and `CONSUMED` records (avoiding Postgres `ON DELETE CASCADE`).
- `src/domain/eligibilityEngine.ts` (`getCannotVerifyReason`) deterministically classifies `CANNOT_VERIFY` catalog items (`MISSING_COMPOSITION_LINES`, `GENERIC_DERIVATIVES`, `UNSPECIFIED_SPECIES`, `UNMAPPED_INGREDIENT`, `INCOMPLETE_RATIOS`) for 1-line UI clarity in `CatalogAndHouseholdView.tsx`.
- `AppProvider` (`signInExternal`) and `AuthAndConsentGate` persist real Supabase `auth.users.id` UUIDs via `BarfiqRepository.upsertExternalUser` across email/password sign-up, sign-in, and OAuth/session hydration while preserving offline local fallback (`usr-*`) when Supabase is unconfigured.

### Client-Side Image Compression (`src/lib/imageCompression.ts`)

Before any avatar, product label photo, or veterinary attachment is saved locally or uploaded to Supabase Storage, `compressImageFile` scales the longest edge to `<= 1200 px` and encodes to WebP (with JPEG fallback), enforcing strict bandwidth and storage economy.

### Supabase PostgreSQL 17 Schema and RLS (`supabase/migrations/20261202000001_barfiq_schema.sql`)

- Defines 30+ normalized tables covering legal consents, households, role memberships (`OWNER`, `ADMIN`, `MEMBER`), dogs, profile versions, restrictions, USDA ingredients, commercial catalog items, composition versions, community verifications, composition reports, recipes, meal plans, feeding events, immutable feeding snapshots, storage locations, stock lots, idempotent stock transactions, shopping lists, health records, and sync checkpoints.
- Row Level Security (`ENABLE ROW LEVEL SECURITY`) is enabled on every public table with `(select auth.uid())` InitPlan policies and `TO authenticated` grants.
- Database triggers enforce:
  - Immutability of `feeding_snapshots` (`UPDATE`/`DELETE` raise exceptions) and versioned entity rows in `dog_profile_versions`, `recipe_versions`, and `product_composition_versions` (`prevent_immutable_version_mutation` in `20261207000001_v22_delta.sql`).
  - Community verification workflow: rejects self-confirmations and automatically promotes `catalog_items.verification_status` from `PENDING_REVIEW` to `VERIFIED` at `>= 3` independent confirmations (or immediately on admin approval).
- RPCs `apply_idempotent_stock_deduction`, `reserve_stock_for_plan` (using `SELECT ... FOR UPDATE`), and `release_plan_reservations` enforce server-side idempotency and real-time reservation lock integrity.
- Verified end-to-end against real PostgreSQL 17 WASM via `@electric-sql/pglite` in `tests/db/postgresSchema.test.ts` (including `20261207000001_v22_delta.sql` ready for live Supabase deployment on `zsqaekkbzlofsrlteoav`).

> **Note:** The live `BARFiq` Supabase project (`https://zsqaekkbzlofsrlteoav.supabase.co`, ref `zsqaekkbzlofsrlteoav`, organization `xmbtasqlcfoxgjhsduvc`, region `eu-west-1`, PostgreSQL 17.12) is provisioned and connected via the `supabase_mcp` server. All migrations (`barfiq_initial_schema`, `barfiq_security_and_fk_indexes`, `catalog_nutrients_extension`) and full idempotent seeds (`supabase/seed.sql`, generated by `scripts/generate-catalog-seed.ts`) are applied and verified: 34 public tables with RLS enabled, `barfiq-media` storage bucket, 17 allergen groups, 37 breeds, 33 nutrients, 66 FEDIAF reference rules, 8 functional tags, 78 bilingual raw BARF staples (1,817 verified USDA nutrient rows; unmeasured values kept `null`), and 69 commercial catalog items (66 imported from `seznam_barf_potravin_pro_import_do_barfiq.md`; 62 flagged `is_unverifiable = true`). Local development reads the URL and modern publishable key from gitignored `.env.local`.

> **Note:** The DeepL MCP server was also checked and returned a corporate Zscaler network interstitial. Per PRP v2.0 Section 1 and Section 5, Czech (`cs.json`) and English (`en.json`) localization bundles are maintained directly in-repo and guarded by automated recursive key-parity tests (`tests/lib/i18n.test.ts`).

## Development, Testing, and Deployment Commands

### Local Development and Verification

```bash
# Install dependencies
npm install

# Run full unit, Postgres 17 WASM, offline Dexie, i18n, and React UI test suite
npm test

# Static type checking and ESLint
npx tsc --noEmit
npm run lint

# Production web + Workbox PWA build (outputs dist/index.html, dist/manifest.webmanifest, dist/sw.js)
npm run build
```

### Android Packaging (Capacitor 7)

```bash
# Build web bundle and sync assets + plugins into native Android project
npm run cap:sync

# Build debug APK (Gradle copyDebugApkToRoot copies BARFiq-v<versionName>.apk to workspace root)
cd android
.\gradlew.bat assembleDebug

# Open native project in Android Studio to compile signed release APK/AAB
npx cap open android
```

> **Note:** On Web/PWA, `vite-plugin-pwa` uses `registerType: 'autoUpdate'` (`skipWaiting: true`, `clientsClaim: true`). Inside native Capacitor Android (`Capacitor.isNativePlatform()`), `src/main.tsx` actively unregisters any legacy Workbox service worker and purges Cache Storage on boot so APK upgrades never serve a stale cached JS bundle.

### Connecting a Remote Supabase Project

Copy `.env.example` to `.env.local` and configure:

```bash
VITE_SUPABASE_URL=https://<20-char-project-ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

Apply all eight migrations in order (`supabase/migrations/20261202000001_barfiq_schema.sql`, `supabase/migrations/20261202000002_catalog_nutrients_extension.sql`, `supabase/migrations/20261207000001_v22_delta.sql`, `supabase/migrations/20261222000001_rls_consent_and_custom_diet.sql`, `supabase/migrations/20261222000002_security_rls_and_governance.sql`, `supabase/migrations/20261222000003_revoke_anon_invite_rpc.sql`, `supabase/migrations/20261223000001_approve_initial_seeded_catalog.sql`, `supabase/migrations/20261223000002_fix_venison_can_verifiability.sql`) and `supabase/seed.sql` to your Supabase project using the Supabase CLI or Supabase MCP.

> **Note:** `src/lib/supabaseClient.ts` reads credentials strictly from build-time environment variables (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` / `VITE_SUPABASE_ANON_KEY`) and clears any legacy `barfiq_supabase_runtime_config_v1` key from `localStorage`. No Supabase configuration controls are exposed in the frontend UI.

## Document History

| Version | Date (YYYY-MM-DD) | Author / Contributor | Description of Changes |
| :--- | :--- | :--- | :--- |
| 1.0.0 | 2026-12-02 | Vojtech Sildberger | Initial technical architecture, deterministic engines, RLS schema, and Capacitor build documentation |
| 1.0.1 | 2026-12-02 | Vojtech Sildberger | Applied and verified BARFiq schema migrations, FK indexes, and reference seeds on live Supabase project `zsqaekkbzlofsrlteoav` |
| 1.1.0 | 2026-12-03 | Vojtech Sildberger | Extended BARF catalog schema (`20261202000002_catalog_nutrients_extension.sql`), added 33-nutrient/8-tag dictionary, seeded 78 raw staples + 69 commercial items (62 unverifiable) idempotently on live Supabase and Dexie |
| 1.2.0 | 2026-12-07 | Vojtech Sildberger | Documented BARFiq v2.2 Delta architecture: deterministic Simplex/B&B ILP solver (`ilpSolver.ts`), Dexie v2 + SQL `stock_reservations` locks, 30-60d retrospective shopping engine, 1-5d rotation engine, PREY 80/10/10 & Monoprotein & custom meal slots, granular EPA/DHA + Ca:P rolling balance, strict entity versioning triggers, expanded health/vet PDF export, community safety locking, and GenAI boundary guard (`i18nLanguageParser.ts`) |
| 1.2.1 | 2026-12-22 | Vojtech Sildberger | Linked `architecture_documentation.md`, fixed directory tree indentation and 35-nutrient count, documented native Android SW cache purge and Gradle APK output task, and listed all three ordered SQL migrations |
| 1.3.0 | 2026-12-22 | Vojtech Sildberger | Documented P0-P3 audit remediation: cloud sync snake_case serializer + reservation RPC dispatch + local SYNCED stamping, Supabase auth UUID mapping (`upsertExternalUser`), `20261222000001_rls_consent_and_custom_diet.sql` RLS consent parity & CUSTOM diet schema, CUSTOM manual macro/kcal overrides, interactive meal slot builder, 21-day window, and community catalog v+1 / merge UI controls |
| 1.4.0 | 2026-12-22 | Vojtech Sildberger | Documented full 8-section audit remediation (Waves 1-4): `feeding_snapshots` and full child-entity cloud sync, expired-lot planner/shopping guards, `20261222000002_security_rls_and_governance.sql` + `20261222000003_revoke_anon_invite_rpc.sql` (live on `zsqaekkbzlofsrlteoav`), runtime `authenticated` RLS PGlite suite, CSP, Android `allowBackup=false` + `network_security_config.xml` + release minification, lazy code-splitting + Latin-only fonts + `flushSyncQueue` mutex, WCAG 2.2 AA contrast/focus/ARIA fixes, and `.github/workflows/ci-security.yml` |
| 1.5.0 | 2026-12-22 | Vojtech Sildberger | Documented strict stock-only diet-style/expiry invariants (`stockLotMatchesDogDietStyle`, `resolveStockLotCategory`, `getEligibleSwapCandidates`) and atomic `deletePlannedDay`, `deleteMealPlan`, and `updatePlannedMealItem` repository operations with ordered sync queue reconciliation |
| 1.6.0 | 2026-12-23 | Vojtech Sildberger | Documented env-only Supabase client (UI settings removed + legacy localStorage override purge), initial seeded catalog approval backfill (`20261223000001_approve_initial_seeded_catalog.sql` + Dexie `2026-12-23-v2.3` seed), collapsible Diary logger with planned-meal reservation consumption (`plannedMealId`), and deterministic daily meal-split presets/validation (`src/domain/mealRoutine.ts`) |
| 1.7.0 | 2026-12-23 | Vojtech Sildberger | Documented `getCannotVerifyReason` catalog safety reason classifier, `cat-imp-konzerva-zverina-100` verifiability fix (`20261223000002_fix_venison_can_verifiability.sql`, PGlite-verified), collapsible commercial catalog UI, atomic `adjustStockLotGrams` / `removeStockLot` repository transactions, and `lock_token`-based `stock_reservations` sync updates |
