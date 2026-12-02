# BARFiq Technical Documentation

This document provides the architectural reference, deterministic nutrition and safety specifications, offline-first persistence design, Supabase PostgreSQL schema details, and Web/PWA/Android build pipeline for BARFiq v2.0.

## System Architecture

BARFiq is a strictly deterministic (zero generative AI) client-first application packaged for Web, Installable PWA (Workbox), and native Android via Capacitor.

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
  data/                           # Breeds (37), Layer 1/2 nutrient specs, USDA + community seeds
  db/
    barfiqDb.ts                   # Dexie 4 schema & indexes
    repositories.ts               # Offline-first repositories + consent & role enforcement
    syncEngine.ts                 # Idempotent sync queue flush + 90-day synced log pruner
  domain/
    dogNeeds.ts                   # Deterministic FEDIAF MER, BARF gram split, micronutrient targets
    eligibilityEngine.ts          # Recursive allergen/intolerance & CANNOT_VERIFY graph evaluator
    nutritionEngine.ts            # Layer 1 exact micronutrient aggregator (null = unknown)
    functionalTracker.ts          # Layer 2 bioactive frequency tracker & missing-group alerts
    recipeBatching.ts             # Recipe yield/portion math, FEFO sort, expiry/low-stock alerts
    mealPlanner.ts                # Deterministic auto-planner, optimizer, stock-deducted shopping list
    vetReportPdf.ts               # Deterministic jsPDF veterinary report generator
  features/                       # auth, diary, planner, stock, dogs, catalog views
  i18n/                           # cs.json, en.json, i18next bootstrap
  lib/                            # imageCompression.ts (<=1200px), supabaseClient.ts
  types/domain.ts                 # Strict TypeScript domain contracts
  validation/schemas.ts           # Zod boundary validation schemas
supabase/
  config.toml
  migrations/20261202000001_barfiq_schema.sql
  seed.sql
android/                          # Synced Capacitor 7 native Android project
```

## Core Deterministic Engines

### Dynamic Dog Nutritional Needs (`src/domain/dogNeeds.ts`)

1. Computes Resting Energy Requirement: `RER = 70 * (weightKg ^ 0.75)`.
2. Applies deterministic FEDIAF multipliers for life stage (`PUPPY_GROWING` scaled by breed size maturity curve, `YOUNG_ADULT`, `ADULT`, `SENIOR`, `PREGNANT_LACTATING`), neutered status, activity level (`LOW`, `NORMAL`, `HIGH`, `WORKING_SPORT`), BCS adjustment (1-9), and MCS adjustment.
3. Outputs daily energy (`merKcal`), total raw food weight (`dailyFoodGrams`), BARF category targets (muscle meat, raw meaty bone, liver, secreting organ, plant/functional), Ca:P ratio bounds (`1.1-1.6` adult, tighter `1.15-1.5` for growing puppies), and all Layer 1 FEDIAF micronutrient targets.

### Recursive Safety Engine (`src/domain/eligibilityEngine.ts`)

`checkEligibility(refKind, refId, restrictions, ctx)` recursively walks:

- `STOCK_LOT` -> underlying `INGREDIENT`, `CATALOG_ITEM`, or `RECIPE_VERSION`
- `RECIPE_VERSION` -> every `RecipeLine` (including nested sub-recipes with cycle guards)
- `CATALOG_ITEM` -> active `ProductCompositionVersion` lines

Hard rules enforced across the engine:

1. **Allergen & Intolerance Blocking (`FORBIDDEN`):** Matches exact ingredient IDs, aliases, and parent allergen groups (`POULTRY`, `BEEF`, `PORK`, `LAMB`, `FISH`, `DAIRY`, `EGG`, `GRAIN`, `SOY`, `LEGUME`).
2. **Incomplete Composition Wall (`CANNOT_VERIFY`):** Triggered whenever `isCompositionComplete === false`, a commercial product has zero lines, an unmapped line lacks an ingredient reference, or label text contains generic derivative keywords (`živočišné deriváty`, `vedlejší produkty`, `animal derivatives`, `meat by-products`).
3. **Worst-Case Precedence:** `FORBIDDEN` > `CANNOT_VERIFY` > `PREFERENCE_ONLY` > `SUITABLE`.
4. **Hard Auto-Plan Exclusion:** `canAutoPlan` is `true` only for `SUITABLE` and `PREFERENCE_ONLY`. Neither `FORBIDDEN` nor `CANNOT_VERIFY` can ever enter `generateWeeklyPlan`, `optimizeMealPlan`, or `generateShoppingListFromPlan`.
5. **Plan Re-Evaluation:** `evaluatePlansAfterRestrictionChange` flags future `meal_plans` (`NEEDS_REVIEW`) and specific `planned_meals` whenever restrictions change, without mutating historical `feeding_snapshots`.

### Two-Layer Nutrition System

- **Layer 1 (`src/domain/nutritionEngine.ts`):** Aggregates known quantitative values for Ca, P, Mg, K, Na, Fe, Zn, Cu, Mn, I, Se, Vitamins A/D/E/K/B1/B2/B6/B12, and Omega 3/6. Missing values are strictly `null` (`unknown`). Each aggregated nutrient tracks `knownTotal`, `hasUnknownSources`, and `isCompletelyUnknown` so unknown measurements are never coerced into `0`.
- **Layer 2 (`src/domain/functionalTracker.ts`):** Counts servings of `ANTIOXIDANTS`, `PROBIOTICS`, `JOINT_COLLAGEN`, `SOLUBLE_FIBER`, `INSOLUBLE_FIBER`, `DIGESTIVE_ENZYMES`, and `OMEGA_MARINE` across configurable 7/14/30-day windows and emits alerts for missing groups.

## Offline-First Persistence and Cloud Sync

### Dexie.js 4 Vault and Idempotency (`src/db/`)

- `BarfiqRepository` blocks dog, plan, stock, and feeding mutations until `user_legal_consents` contains an acceptance matching `LEGAL_CONSENT_VERSION = '2026-10-v2.0'`.
- `logFeedingEvent` executes inside a single Dexie read-write transaction that writes `feeding_events`, an immutable `feeding_snapshots` record, a `stock_transactions` entry keyed by unique `idempotencyKey`, decrements `stock_lots`, and enqueues a `syncQueue` item. Replaying the same `clientOperationId` returns the existing record with zero duplicate stock deductions.
- `pruneHistoricalLocalCache` removes local `SYNCED` `feeding_events`, `feeding_snapshots`, `weight_records`, and `health_events` older than 90 days while preserving all `PENDING_UPLOAD` entries, active dogs, and current stock.

### Client-Side Image Compression (`src/lib/imageCompression.ts`)

Before any avatar, product label photo, or veterinary attachment is saved locally or uploaded to Supabase Storage, `compressImageFile` scales the longest edge to `<= 1200 px` and encodes to WebP (with JPEG fallback), enforcing strict bandwidth and storage economy.

### Supabase PostgreSQL 17 Schema and RLS (`supabase/migrations/20261202000001_barfiq_schema.sql`)

- Defines 30+ normalized tables covering legal consents, households, role memberships (`OWNER`, `ADMIN`, `MEMBER`), dogs, profile versions, restrictions, USDA ingredients, commercial catalog items, composition versions, community verifications, composition reports, recipes, meal plans, feeding events, immutable feeding snapshots, storage locations, stock lots, idempotent stock transactions, shopping lists, health records, and sync checkpoints.
- Row Level Security (`ENABLE ROW LEVEL SECURITY`) is enabled on every public table with `(select auth.uid())` InitPlan policies and `TO authenticated` grants.
- Database triggers enforce:
  - Immutability of `feeding_snapshots` (`UPDATE`/`DELETE` raise exceptions).
  - Community verification workflow: rejects self-confirmations and automatically promotes `catalog_items.verification_status` from `PENDING_REVIEW` to `VERIFIED` at `>= 3` independent confirmations (or immediately on admin approval).
- RPC `apply_idempotent_stock_deduction` enforces server-side idempotency on `stock_transactions.idempotency_key`.
- Verified end-to-end against real PostgreSQL 17 WASM via `@electric-sql/pglite` in `tests/db/postgresSchema.test.ts`.

> **Note:** During environment setup, the Supabase MCP server was queried (`list_projects`, `get_project`). Because the workspace-supplied identifier `e44765f0-26bb-4efc-9e0b-2f21f28eb682` is a 36-character UUID rather than a 20-character Supabase project ref (and existing org projects belong to unrelated apps), migrations were validated locally via PostgreSQL 17 WASM (`@electric-sql/pglite`) and runtime Supabase URL + Publishable Key configuration was built into the app UI and `.env.example`.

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

# Open native project in Android Studio to compile APK/AAB
npx cap open android
```

### Connecting a Remote Supabase Project

Copy `.env.example` to `.env.local` and configure:

```bash
VITE_SUPABASE_URL=https://<20-char-project-ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

Apply `supabase/migrations/20261202000001_barfiq_schema.sql` and `supabase/seed.sql` to your Supabase project using the Supabase CLI or Supabase MCP once the 20-character project ref is provisioned.

## Document History

| Version | Date (YYYY-MM-DD) | Author / Contributor | Description of Changes |
| :--- | :--- | :--- | :--- |
| 1.0.0 | 2026-12-02 | Vojtech Sildberger | Initial technical architecture, deterministic engines, RLS schema, and Capacitor build documentation |
