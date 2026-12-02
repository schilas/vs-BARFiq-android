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
