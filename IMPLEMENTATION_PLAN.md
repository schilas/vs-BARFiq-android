# BARFiq Implementation Plan

Tracks all phases, components, and verification checkpoints for BARFiq Web, PWA, and Capacitor Android (`barfiq_product_requirements_prompt_prp_v2_0.md`). Updated continuously after every logical step.

## Phase 0: Governance & Project Scaffolding
- [x] Create `WORKSPACE_SKILLS.md`, `CONTINUITY.md`, `SPEC.md`, and `IMPLEMENTATION_PLAN.md`
- [x] Scaffold Vite + React 19 + TypeScript + Tailwind v4 + PWA + Capacitor + Vitest (`package.json`, `tsconfig.json`, `vite.config.ts`, `eslint.config.js`, `.gitignore`, `.env.example`)
- [x] Install dependencies and verify smoke test + `tsc --noEmit`

## Phase 1: Domain Contracts, Reference Catalogs & Dynamic Dog Needs (TDD)
- [x] Define strict domain types (`src/types/domain.ts`)
- [x] Seed 35+ dog breeds (`src/data/breeds.ts`), Layer 1 micronutrients + Layer 2 functional tags (`src/data/nutrients.ts`), and 45+ USDA raw BARF ingredients + sample commercial mixes (`src/data/catalogSeed.ts`)
- [x] TDD: Implement and verify dynamic FEDIAF dog nutritional needs calculator (`src/domain/dogNeeds.ts`, `tests/domain/dogNeeds.test.ts`)

## Phase 2: Recursive Safety Engine & Two-Layer Nutrition Engine (TDD)
- [x] TDD: Implement recursive allergen/intolerance & `CANNOT_VERIFY` engine + future plan invalidation (`src/domain/eligibilityEngine.ts`, `tests/domain/eligibilityEngine.test.ts`)
- [x] TDD: Implement Layer 1 quantitative micronutrient aggregator (`null` = `"unknown"`, never `0`, `Ca:P` ratio) (`src/domain/nutritionEngine.ts`)
- [x] TDD: Implement Layer 2 functional bioactive frequency tracker & missing-group alerts (`src/domain/functionalTracker.ts`, `tests/domain/nutritionAndFunctional.test.ts`)

## Phase 3: Recipes, Batching, Deterministic Auto-Planner & Shopping Lists (TDD)
- [x] TDD: Implement versioned recipes, freezer batch yield/portion calculator, FEFO sorting, and expiry/low-stock alerts (`src/domain/recipeBatching.ts`)
- [x] TDD: Implement deterministic weekly auto-planner (`MANUAL`, `AUTO_GENERATE`, `OPTIMIZE`) and stock-deducted shopping list with optional manual pricing (`src/domain/mealPlanner.ts`, `tests/domain/recipeAndPlanner.test.ts`)

## Phase 4: Supabase PostgreSQL Schema, RLS, PGlite Verification & Media/PDF Utilities (TDD)
- [x] Author full PostgreSQL schema, RLS policies, grants, triggers, idempotent stock RPC, and storage policies (`supabase/migrations/20261202000001_barfiq_schema.sql`, `supabase/seed.sql`)
- [x] TDD: Verify schema, RLS enabled flags, 3-user community auto-verification trigger, and idempotent stock RPC against PostgreSQL 17 WASM (`tests/db/postgresSchema.test.ts`)
- [x] TDD: Implement mandatory client-side `<= 1200px` WebP/JPEG image compressor (`src/lib/imageCompression.ts`), Supabase client (`src/lib/supabaseClient.ts`), and Veterinary PDF report generator (`src/domain/vetReportPdf.ts`, `tests/lib/imageAndPdf.test.ts`)

## Phase 5: Offline-First Dexie.js Database, Idempotent Sync Queue & 90-Day Window (TDD)
- [x] TDD: Implement Dexie 4 IndexedDB schema (`src/db/barfiqDb.ts`), offline-first repositories (`src/db/repositories.ts`), idempotent sync queue & 90-day local cache pruner (`src/db/syncEngine.ts`, `tests/db/offlineSyncAndRepos.test.ts`)

## Phase 6: Localization (CZ/EN) & AURA Light/Dark Design System (TDD)
- [x] TDD: Create complete Czech (`cs.json`) and English (`en.json`) bundles with 100% key parity, zero em/en-dashes, and zero emojis (`src/i18n/`, `tests/lib/i18n.test.ts`)
- [x] Implement AURA Light & Dark tokens (`src/styles/tokens.css`), `AppContext.tsx`, `AppShell.tsx` (5-item Hick's Law nav), `SafetyBadge.tsx`, `SearchableSelect.tsx`, and `CompressedPhotoInput.tsx`

## Phase 7: Complete Feature Views & End-to-End Integration Tests (TDD)
- [x] Implement `AuthAndConsentGate.tsx` (Email/Password + Google OAuth + Local Mode + Mandatory Liability Waiver)
- [x] Implement `DiaryView.tsx` (Quick meal log, live recursive safety warning, immutable snapshots, Layer 1 & Layer 2 dashboard)
- [x] Implement `PlannerView.tsx` (Manual / Auto-Generate / Optimize weekly plan, `NEEDS_REVIEW` banner, Shopping List with optional manual prices)
- [x] Implement `StockAndRecipesView.tsx` (Freezer/Fridge/Pantry FEFO stock, expiry/low-stock alerts, versioned Recipe & Batch Producer)
- [x] Implement `DogsAndHealthView.tsx` (Breed catalog, dynamic needs, profile versions, restrictions, Weight/Stool/Vet logs & PDF export)
- [x] Implement `CatalogAndHouseholdView.tsx` (USDA + Community catalog with `PENDING_REVIEW -> VERIFIED`, label photos, error reports, dog-filtered Community Recipes gallery, Household Owner/Admin/Member sharing)
- [x] TDD: End-to-end UI flow integration tests (`tests/ui/barfiqFlows.test.tsx`)

## Phase 8: PWA Assets, Capacitor Android Sync, Full Audit & Diataxis Documentation
- [x] Generate AURA PWA icons (`public/favicon.svg`, `public/pwa-192x192.png`, `public/pwa-512x512.png`) and build Workbox PWA bundle (`npm run build`)
- [x] Configure `capacitor.config.ts`, generate & sync native Android project (`npx cap add android` + `npx cap sync android`)
- [x] Run full verification gate (`npm test`, `npx tsc --noEmit`, `npm run lint`, `npm run build`, zero em/en-dash audit, live preview HTTP 200 smoke check)
- [x] Create Diataxis Confluence documentation (`documentation/user_documentation.md` and `documentation/technical_documentation.md`)
- [x] Final review, update `CONTINUITY.md` & `IMPLEMENTATION_PLAN.md`, and complete `/goal` checklist

---

## BARFiq v2.2 Delta Implementation Plan

Gap analysis completed on `2026-12-07` against `barfiq_product_requirements_prompt_prp_v2_0.md` and existing v2.1.1 codebase. Executed iteratively via TDD (Red -> Green -> Refactor) with individual Conventional Commits per completed feature.

### Delta Feature 5: Granular Nutrition (EPA/DHA + Ca:P across rolling windows)
- [x] Extend `NutrientKey`, `NUTRIENT_DEFINITIONS`, and USDA ingredient catalog with exact `epa_mg` and `dha_mg` values (`null` = unknown)
- [x] Extend `nutritionEngine.ts` with `omega3Breakdown` (EPA, DHA, EPA+DHA, EPA:DHA ratio) and rolling multi-day window calculations (`1 | 7 | 14 | 30 | 60` days)
- [x] Add Granular Ca:P & EPA/DHA breakdown UI card and rolling window selector in `DiaryView.tsx`
- [x] Verify via TDD unit tests (`tests/domain/nutritionAndFunctional.test.ts`), `tsc`, `lint`, and commit

### Delta Feature 6: Data Immutability (Strict Entity Versioning & Immutable Feeding Snapshots)
- [x] Add `updateProductCompositionVersion` repository method + UI versioning flows for products and recipes
- [x] Enforce Dexie runtime immutability hooks (`barfiqDb.ts`) on `feedingSnapshots`, `dogProfileVersions`, `recipeVersions`, `productCompositionVersions`
- [x] Freeze `caToPRatio`, `proteinGramsByGroup`, and `entityVersionRefs` in `FeedingSnapshot` and switch `DiaryView`/`DogsAndHealthView` to `snapshotToMealNutritionSummary` (zero live re-aggregation)
- [x] Add PostgreSQL `BEFORE UPDATE` immutability triggers in `supabase/migrations/20261207000001_v22_delta.sql` and verify via PGlite
- [x] Verify via TDD tests (`tests/db/offlineSyncAndRepos.test.ts`, `tests/db/postgresSchema.test.ts`) and commit

### Delta Feature 4: Diet Styles & Routines (PREY 80/10/10, Monoprotein, Custom Meal Slots)
- [x] Add `dietStyle` (`BARF_CLASSIC` | `PREY_80_10_10` | `MONOPROTEIN`), `monoproteinSource`, and `mealSlotRoutines` to `Dog`, `DogProfileVersion`, Zod schemas, Dexie, and SQL migration
- [x] Update `dogNeeds.ts` for exact PREY 80/10/10 proportions and Monoprotein rules
- [x] Update `mealPlanner.ts` to filter strictly to `monoproteinSource` and distribute daily gram targets into custom user-defined meal slots (e.g., Morning=Bones, Evening=Muscle)
- [x] Add Diet Style, Monoprotein, and Meal Slot Routine UI controls in `DogsAndHealthView.tsx` and slot labels in `PlannerView.tsx`
- [x] Verify via TDD tests (`tests/domain/dogNeeds.test.ts`, `tests/domain/recipeAndPlanner.test.ts`) and commit

### Delta Feature 3: Intelligent Rotation (Deterministic 1-5 Day Penalty Weights)
- [x] Build pure deterministic `src/domain/rotationEngine.ts` scoring 1-5 day recency penalties for ingredients and protein groups from immutable snapshots and prior planned days
- [x] Integrate rotation penalties into `mealPlanner.ts` candidate scoring and `BarfiqRepository.generateAndSaveWeeklyPlan`
- [x] Surface variety/rotation summary in `PlannerView.tsx`
- [x] Verify via TDD tests (`tests/domain/rotationEngine.test.ts`) and commit

### Delta Feature 1: Inventory-Driven Planning (ILP Simplex/B&B + Real-Time Reservation Locks)
- [x] Build pure deterministic Simplex + Branch-and-Bound ILP solver (`src/domain/ilpSolver.ts`) enforcing hard constraints `Allocation(item) <= AvailableStock(item)`
- [x] Add `StockReservation` entity, Dexie v2 `stockReservations` store, atomic lock/release/consume transactions in `repositories.ts`, and `stock_reservations` table + RLS + RPC in SQL migration
- [x] Integrate unreserved stock querying and ILP solver into `mealPlanner.ts` and `BarfiqRepository`
- [x] Surface Reserved vs Available grams in `StockAndRecipesView.tsx` and inventory-driven lock controls in `PlannerView.tsx`
- [x] Verify via TDD tests (`tests/domain/ilpSolver.test.ts`, `tests/db/offlineSyncAndRepos.test.ts`, `tests/db/postgresSchema.test.ts`) and commit

### Delta Feature 2: Retrospective Shopping Engine (30-60d Audit + Retail Pack Rounding)
- [ ] Build pure deterministic `src/domain/retrospectiveShopping.ts` auditing 30-60d immutable `FeedingSnapshot` logs for Ca:P, Zn, Cu, EPA/DHA deficits and >60% protein overexposure
- [ ] Generate allergen-safe corrective shopping items deducting unreserved stock and rounding up to retail pack sizes (`packSizeGrams`, `packCount`)
- [ ] Add repository persistence and Retrospective Audit & Corrective Shopping UI in `PlannerView.tsx`
- [ ] Verify via TDD tests (`tests/domain/retrospectiveShopping.test.ts`) and commit

### Delta Feature 7: Expanded Health Tracking & Veterinary PDF Export
- [ ] Extend `HealthEvent` with `medicationDosage`, `medicationFrequency`, `vaccineBatch`, `nextDueDate` (+ Zod schema, Dexie, SQL migration)
- [ ] Add contextual Symptom severity, Medication dosage/frequency, and Vaccination batch/next-due UI fields in `DogsAndHealthView.tsx`
- [ ] Expand `vetReportPdf.ts` with dedicated Symptoms, Medications (with dosages), Vaccinations, and EPA/DHA sections
- [ ] Verify via TDD tests (`tests/lib/imageAndPdf.test.ts`, `tests/db/offlineSyncAndRepos.test.ts`) and commit

### Delta Feature 8: Community Safety Filtering (Hide/Lock Unsafe Recipes Behind Severe Warnings)
- [ ] Add `evaluateCommunityRecipeSafety` domain helper classifying `SAFE` / `PREFERENCE_WARN` / `SEVERE_LOCK` with exact violated allergen/intolerance/vet constraints
- [ ] Default `CatalogAndHouseholdView.tsx` to dynamically hide unsafe recipes for the active dog; lock revealed unsafe recipes behind severe UI warnings requiring explicit risk acknowledgment before unlock/save
- [ ] Verify via TDD unit & UI tests (`tests/domain/eligibilityEngine.test.ts`, `tests/ui/barfiqFlows.test.tsx`) and commit

### Delta Feature 9: Localization & GenAI Bounds (`react-i18next` CZ/EN + Determinism Audit)
- [ ] Replace remaining hardcoded Czech UI strings across all views with `react-i18next` keys and ensure 100% CZ/EN parity (zero em/en-dashes, zero emojis)
- [ ] Add `src/lib/i18nLanguageParser.ts` strictly bounding optional LLM assistance to UI translations and language parsing only
- [ ] Add `tests/domain/determinismAndGenAiBounds.test.ts` proving zero GenAI/network/randomness in `src/domain/` and identical repeated ILP solver runs
- [ ] Fix `tests/ui/barfiqFlows.test.tsx` env isolation and add v2.2 UI integration tests; commit

### Final Verification & Documentation Gate
- [ ] Run full verification suite (`npm test`, `npx tsc --noEmit`, `npm run lint`, `npm run build`, em/en-dash scan, PGlite SQL verification)
- [ ] Update `SPEC.md`, `CONTINUITY.md`, `documentation/user_documentation.md`, and `documentation/technical_documentation.md`
- [ ] Commit documentation updates and output final 9-feature verification checklist
