# BARFiq Implementation Plan & Progress Tracker

Last updated: 2026-12-02

## Phase 1: Governance Files, Project Scaffolding & Test Harness
- [x] Create `WORKSPACE_SKILLS.md`, `CONTINUITY.md`, `SPEC.md`, `IMPLEMENTATION_PLAN.md`, `.gitignore`, `.env.example`
- [ ] Scaffold `package.json`, `tsconfig.json`, `vite.config.ts` (PWA + Vitest), `eslint.config.js`, `index.html`, and deterministic PWA icons (`public/icon.svg`, `pwa-192x192.png`, `pwa-512x512.png`)
- [ ] Verify `npx tsc --noEmit` and initial smoke test via `npx vitest run`

## Phase 2: Domain Contracts, Reference Catalogs & Deterministic Nutrition Engine (TDD)
- [ ] Define strict TypeScript contracts (`src/types/domain.ts`) and Zod boundary schemas (`src/validation/schemas.ts`)
- [ ] Author reference catalogs: `src/data/breedsCatalog.ts` (25+ breeds across 5 sizes + crossbreeds), `src/data/nutrientsCatalog.ts` (Layer 1 micronutrients + Layer 2 functional tags), `src/data/seedIngredients.ts` (35+ USDA raw ingredients + sample commercial items + starter recipes)
- [ ] TDD Slice 2A: `src/domain/nutritionTargets.ts` + `tests/domain/nutritionTargets.test.ts` (exact age, MBW, RER/MER, dynamic FEDIAF micronutrient ranges)
- [ ] TDD Slice 2B: `src/domain/nutritionEngine.ts` + `tests/domain/nutritionEngine.test.ts` (Layer 1 null="unknown" aggregation, Ca:P ratio, daily/weekly/monthly balance, Layer 2 functional frequency alerts)

## Phase 3: Hard Safety Engine, Inventory/Batching, Auto-Planner & Community/Health Engines (TDD)
- [ ] TDD Slice 3A: `src/domain/safetyEngine.ts` + `tests/domain/safetyEngine.test.ts` (recursive allergen/alias/group check, incomplete composition -> `CANNOT_VERIFY`, future plan `NEEDS_REVIEW` invalidation)
- [ ] TDD Slice 3B: `src/domain/inventoryEngine.ts` + `tests/domain/inventoryEngine.test.ts` (recipe versioning, freezer batch yield/portions, immutable `FeedingSnapshot`, FEFO expiry & low-stock alerts)
- [ ] TDD Slice 3C: `src/domain/plannerEngine.ts` + `tests/domain/plannerEngine.test.ts` (MANUAL / AUTO_GENERATE / OPTIMIZE weekly planner strictly excluding `FORBIDDEN`/`CANNOT_VERIFY`, FEFO stock use, shopping list with optional manual pricing)
- [ ] TDD Slice 3D: `src/domain/communityWorkflow.ts`, `src/domain/imageCompression.ts`, `src/domain/syncPolicy.ts`, `src/domain/veterinaryPdf.ts` + full unit test suites

## Phase 4: Supabase PostgreSQL Schema, RLS Policies & PGlite Verification (TDD)
- [ ] Write `supabase/config.toml`, `supabase/migrations/20261202000001_barfiq_initial_schema.sql`, and `supabase/seed.sql` (all PRP Section 6 tables, FK indexes, `TO authenticated` RLS, `WITH CHECK`, immutability & verification triggers, idempotent stock RPC, Storage policies)
- [ ] Verify migrations, RLS household isolation, snapshot immutability, idempotent stock RPC, and 3-user community verification trigger via `tests/database/supabaseMigrations.test.ts` on `@electric-sql/pglite`

## Phase 5: Offline-First Dexie.js Database, Idempotent Sync Queue & Supabase Client (TDD)
- [ ] Implement `src/db/database.ts`, `src/db/seedLocalDb.ts`, `src/lib/supabase.ts`, `src/db/repository.ts`
- [ ] Verify consent gating, household roles (`OWNER`/`ADMIN`/`MEMBER`), idempotent offline feeding stock deduction (no double-deduction), and 90-day synced log pruning via `tests/db/offlineSyncAndIdempotency.test.ts`

## Phase 6: Localization (CZ/EN), AURA Design Tokens & Complete UI Application
- [ ] Implement `src/i18n/index.ts`, `src/i18n/locales/cs.json`, `src/i18n/locales/en.json` (100% parity, zero em-dashes)
- [ ] Implement AURA Light & Dark CSS tokens (`src/styles/tokens.css`, `src/styles/app.css`) with WCAG AA contrast, `>=44px` targets, tactile motion, and reduced-motion support
- [ ] Build `AppContext`, `AuthScreen`, `LegalConsentGate`, `AppShell`, `EligibilityBadge`, `ImageUploadField`
- [ ] Build all 5 screens: `DashboardPage`, `PlannerAndLogPage`, `InventoryPage`, `DogsAndHealthPage`, `CatalogAndHouseholdPage`

## Phase 7: UI Integration Tests, Design Compliance, PWA Build & Capacitor Android
- [ ] Implement `tests/ui/appFlows.test.tsx` and `tests/ui/designCompliance.test.ts` and verify all tests pass
- [ ] Configure `capacitor.config.ts`, run production `npm run build` (verifying PWA manifest + service worker), and run `npx cap add android` + `npx cap sync android`

## Phase 8: Completion Gate, Code Review & Diataxis Documentation
- [ ] Run full verification suite: `npx vitest run`, `npx tsc --noEmit`, `npm run lint`, `npm run build`, `npx cap sync android`, `npm audit --omit=dev`
- [ ] Create `documentation/user_documentation.md` and `documentation/technical_documentation.md` following `documentation-writer` skill
- [ ] Update `IMPLEMENTATION_PLAN.md` and `CONTINUITY.md`, verify clean `git status`, and output final verification checklist
