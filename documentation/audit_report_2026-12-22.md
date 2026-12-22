# BARFiq QA & Architecture Audit Report

**Date:** 2026-12-22  
**Scope:** BARFiq v2.0 baseline + v2.2 Delta (Domain, Dexie Persistence, Supabase PostgreSQL Migrations/RLS, React UI, i18n, and Automated Tests)  
**Test & Build Baseline:** `15/15` test files (`53/53` tests passed), `npx tsc --noEmit` PASS, `npm run lint` PASS, `npm run build` PASS (Workbox PWA, 49 precached entries)

---

## Executive Summary

| Status | Count | Areas |
| :--- | :---: | :--- |
| **IMPLEMENTED** | 3 | Recursive Safety Engine (#3), Intelligent Rotation (#6), Retrospective Shopping (#7) |
| **PARTIAL** | 5 | Auth/Roles/Legal Gate (#1), Dog Profiles/Diet Styles/Routines (#2), Two-Layer Nutrition (#4), Inventory-Driven ILP Planning (#5), Immutability/Sync/Media/Health/Community/i18n (#8) |
| **NOT IMPLEMENTED** | 0 | None |

- Zero `TODO`, `FIXME`, `HACK`, or `STUB` markers exist in `src/`.
- Offline-first local execution (Domain math, Dexie persistence, React UI, CZ/EN localization, and PGlite Postgres 17 schema verification) is solid and strictly deterministic.
- The highest-impact gaps are in **live Supabase cloud sync wiring** (camelCase vs. snake_case payload mismatch, Supabase `auth.users.id` mapping, and reservation RPC invocation) and a few **UI/domain feature gaps** (`CUSTOM` diet style + manual macro overrides, interactive custom meal slot editor, 21-day rolling window option, and community composition v+1 / duplicate merge UI controls).

---

## Part 1: Meal-Planning Stock-Only Hardening (Verified & Completed)

| Invariant | Verdict | Evidence |
| :--- | :---: | :--- |
| **1. Strict Stock-Only Source** | `[FIXED]` | Removed unstocked catalog fallback in `src/domain/mealPlanner.ts:75-180`, removed unstocked eggshell/vegetable/fruit/dairy injections in custom and standard routines, and added active-household filtering (`lot.householdId === dog.householdId`). |
| **2. No Bypass Mode** | `[FIXED]` | Removed `strictInventoryOnly` flag from `src/domain/mealPlanner.ts:31-40` and `src/db/repositories.ts:1193-1200`; replaced UI checkbox with a read-only lock badge in `src/features/planner/PlannerView.tsx:308-319`; restricted manual planned meals to unreserved `STOCK_LOT` records in `src/db/repositories.ts:1425-1545`. |
| **3. Quantity Ceiling** | `[FIXED]` | `src/domain/ilpSolver.ts:51-59` (`[PASS]`) enforced `allocatedGrams <= availableGrams`; fixed `optimizeMealPlan` (`src/domain/mealPlanner.ts:583-672`) and `optimizeExistingPlan` (`src/db/repositories.ts:1310-1423`) to honor other plans' active reservations and atomically replace reservation locks. |
| **4. Insufficient / Empty Stock** | `[FIXED]` | Added deterministic `stockShortfallGrams` (`src/domain/mealPlanner.ts:569-579`), empty-stock/slot-shortfall UI notices (`src/features/planner/PlannerView.tsx:416-465`), CZ/EN parity keys (`src/i18n/locales/cs.json:161-165`, `en.json:161-165`), and live `createdAt` timestamp persistence on regenerated plans (`src/db/repositories.ts:1260-1270`). |
| **5. Preserved Core Rules** | `[PASS]` | Deterministic math (zero LLM/network/`Math.random()` in `src/domain/`), recursive `FORBIDDEN`/`CANNOT_VERIFY` exclusions, BARF/PREY/Monoprotein styles, meal slots, 1-5d rotation penalties, and atomic reservation locks all verified passing. |

---

## Part 2: End-to-End Validation Matrix (BARFiq v2.0 + v2.2 Delta)

### 1. Auth, Roles & Legal Gate — `PARTIAL`

**Implemented**
- Email/password sign-in/sign-up, Google OAuth, and offline local fallback (`src/features/auth/AuthAndConsentGate.tsx:37-77, 307-327`).
- Household role guards (`OWNER`, `ADMIN`, `MEMBER`) in `BarfiqRepository.requireHouseholdRole` (`src/db/repositories.ts:300-313`).
- Row-Level Security enabled with `(select auth.uid())` across all 35 `public.*` tables (`supabase/migrations/20261202000001_barfiq_schema.sql:70-112, 650-895`, `supabase/migrations/20261207000001_v22_delta.sql:108, 198-206`).
- Mandatory versioned liability waiver blocking app entry and repository writes until accepted (`src/features/auth/AuthAndConsentGate.tsx:92-167`, `src/db/repositories.ts:212-217`).

**Gaps**
1. **High — Cloud auth user ID mismatch (`upsertExternalUser` unwired):** `src/features/auth/AuthAndConsentGate.tsx:46-55` calls `signInLocal(...)` after Supabase `signUp`/`signInWithPassword`, creating a local `usr-*` ID instead of persisting the real Supabase `auth.users.id` UUID via `repo.upsertExternalUser` (`src/db/repositories.ts:193-196`, currently uncalled).
2. **Medium — Inconsistent RLS consent enforcement:** `supabase/migrations/20261202000001_barfiq_schema.sql:808-843` and `supabase/migrations/20261207000001_v22_delta.sql:201-204` check `private.is_household_member(household_id)` on `stock_lots`, `stock_transactions`, `stock_reservations`, `shopping_lists`, `shopping_items`, `weight_records`, and `health_events`, but omit `and private.has_accepted_legal_consent()` on `WITH CHECK` (unlike `dogs`, `meal_plans`, `feeding_events`, and `feeding_snapshots`).
3. **Medium — Pending live cloud migration:** `supabase/migrations/20261207000001_v22_delta.sql` is verified in PGlite (`tests/db/postgresSchema.test.ts:16-42`) but has not yet been applied to live Supabase project `zsqaekkbzlofsrlteoav` (`CONTINUITY.md:65`).

---

### 2. Dog Profiles, Diet Styles & Routines — `PARTIAL`

**Implemented**
- 37-breed reference catalog (`src/data/breeds.ts`).
- Dynamic FEDIAF MER, daily raw grams, `Ca:P` corridors, and Layer 1 micronutrient targets reacting to weight, target weight, age, life stage, activity, BCS, and MCS (`src/domain/dogNeeds.ts:65-212`).
- Diet styles `BARF_CLASSIC`, `PREY_80_10_10`, and `MONOPROTEIN` (`src/types/domain.ts:75`, `src/domain/dogNeeds.ts:118-154`, `src/features/dogs/DogsAndHealthView.tsx:66-68, 169-185`).
- Custom daily meal slot routine support in domain, repository, and SQL (`src/domain/mealPlanner.ts:251-395`, `supabase/migrations/20261207000001_v22_delta.sql:70-82`).

**Gaps**
1. **Medium — Missing `CUSTOM` diet style & manual macro overrides:** `DietStyle` (`src/types/domain.ts:75`, `supabase/migrations/20261207000001_v22_delta.sql:72`) supports only `'BARF_CLASSIC' | 'PREY_80_10_10' | 'MONOPROTEIN'`. `Dog` and `calculateDogNutritionalNeeds` have no manual macro override fields (e.g., custom muscle/bone/organ/plant ratios or calorie overrides).
2. **Low — Preset-only meal slot routine UI:** `src/features/dogs/DogsAndHealthView.tsx:28-35, 68, 162` only offers two presets (`STANDARD` vs. hardcoded `MORNING_BONES_EVENING_MUSCLE_ROUTINE`) without an interactive builder for arbitrary slot counts, names, or category assignments.

---

### 3. Recursive Safety Engine — `IMPLEMENTED`

- Recursively traverses `STOCK_LOT` -> `INGREDIENT` / `CATALOG_ITEM` / `RECIPE_VERSION` (including nested sub-recipes) with cycle guard `visited: Set<string>` (`src/domain/eligibilityEngine.ts:103-239`).
- Enforces strict precedence `FORBIDDEN > CANNOT_VERIFY > PREFERENCE_ONLY > SUITABLE` (`src/domain/eligibilityEngine.ts:242-265`).
- Strictly excludes `FORBIDDEN` and `CANNOT_VERIFY` from auto-plans, optimization, and shopping lists (`src/domain/mealPlanner.ts:91-94, 294-298, 439-443, 616-619, 686-690`).
- Adding or deleting a restriction immediately flags affected future plans as `NEEDS_REVIEW` while leaving historical `feeding_snapshots` untouched (`src/domain/eligibilityEngine.ts:268-307`, `src/db/repositories.ts:468-503`).
- Verified by `tests/domain/eligibilityEngine.test.ts`, `tests/domain/recipeAndPlanner.test.ts`, and `tests/db/offlineSyncAndRepos.test.ts`.

---

### 4. Two-Layer Deterministic Nutrition — `PARTIAL`

**Implemented**
- Layer 1 exact micronutrients (35 keys including `epa_mg` and `dha_mg`; plant ALA excluded from marine EPA/DHA; missing values strictly `null`, never `0`; dynamic `Ca:P` ratio) (`src/domain/nutritionEngine.ts:154-365`, `src/data/nutrients.ts`).
- Layer 2 functional tags (`ANTIOXIDANTS`, `PROBIOTICS`, `JOINT_COLLAGEN`, fibers, enzymes, marine omega) and missing-group alerts (`src/domain/functionalTracker.ts:20-75`).
- Rolling multi-day windows computed strictly from immutable `FeedingSnapshot` records via `snapshotToMealNutritionSummary` (`src/domain/nutritionEngine.ts:390-450`, `src/features/diary/DiaryView.tsx:167-180`).

**Gaps**
1. **Low — Missing `21`-day window selector in UI:** `src/features/diary/DiaryView.tsx:41` exposes `1 | 7 | 14 | 30 | 60` day rolling windows; `21` days is not exposed as a UI button (though `evaluateRollingWindowNutrition` accepts any positive `windowDays`).

---

### 5. Inventory-Driven ILP Planning — `PARTIAL`

**Implemented**
- Queries unreserved stock (`remainingGrams - activeReservations`) across Freezer, Fridge, and Pantry (`src/domain/ilpSolver.ts:51-59`, `src/db/repositories.ts:617-637`).
- Pure deterministic Two-Phase Simplex + Branch-and-Bound ILP solver enforcing `Allocation(item) <= AvailableStock(item)` (`src/domain/ilpSolver.ts:62-515`).
- Unconditional stock-only auto-generation, optimization, and manual planning with zero unstocked fallback and no UI bypass toggle (`src/domain/mealPlanner.ts:75-672`, `src/db/repositories.ts:1193-1555`, `src/features/planner/PlannerView.tsx:18-320`).
- Atomic Dexie reservation locks consumed on feeding log (`src/db/repositories.ts:1141-1166`) or releasable (`src/db/repositories.ts:703-726`); Postgres `FOR UPDATE` RPCs `reserve_stock_for_plan` and `release_plan_reservations` (`supabase/migrations/20261207000001_v22_delta.sql:111-190`, PGlite-verified in `tests/db/postgresSchema.test.ts:169-192`).
- FEFO sorting, expiry/low-stock alerts, and versioned recipe batching (`src/domain/recipeBatching.ts`, `src/features/stock/StockAndRecipesView.tsx`).

**Gaps**
1. **High — Cloud sync does not call Postgres reservation RPCs:** `src/db/syncEngine.ts:28-55` never calls `reserve_stock_for_plan` or `release_plan_reservations`, and `generateAndSaveWeeklyPlan` (`src/db/repositories.ts:1303`) does not enqueue generated `stock_reservations` into `syncQueue` (only `reserveStockLotManually` and `addManualPlannedMeal` enqueue them).

---

### 6. Intelligent Rotation — `IMPLEMENTED`

- Deterministic 1-5 day decay penalty weights on recently fed ingredients and animal protein families (`src/domain/rotationEngine.ts:1-208`).
- Integrated into ILP objective scoring (`src/domain/mealPlanner.ts:144-156, 250, 603`), `BarfiqRepository.generateAndSaveWeeklyPlan` / `optimizeExistingPlan` (`src/db/repositories.ts:1244, 1363`), and surfaced in `PlannerView.tsx:76-86, 267-276`.
- Verified by `tests/domain/rotationEngine.test.ts`.

---

### 7. Retrospective Shopping (30-60d) — `IMPLEMENTED`

- Audits immutable `FeedingSnapshot` logs over 30-60 days for `CA_P_RATIO`, `ZINC`, `COPPER`, `EPA_DHA`, `PROTEIN`, and `FAT` deficits plus >60% single-protein overexposure (`src/domain/retrospectiveShopping.ts:99-243`).
- Generates allergen-safe corrective shopping lists deducting unreserved stock and rounding up to retail pack sizes (`src/domain/retrospectiveShopping.ts:82-96, 287-448`), with optional manual pricing that never blocks planning.
- Persisted via `BarfiqRepository.generateAndSaveRetrospectiveShoppingList` (`src/db/repositories.ts:1597-1660`), wired in `src/features/planner/PlannerView.tsx:212-222, 480-530`, and verified by `tests/domain/retrospectiveShopping.test.ts` and `tests/domain/determinismAndGenAiBounds.test.ts`.

---

### 8. Data Immutability, Offline Sync, Media, Health, Community & Localization — `PARTIAL`

**Implemented**
- **Immutability:** Dexie runtime `updating` hooks (`src/db/barfiqDb.ts:115-153`) and Postgres `BEFORE UPDATE` triggers (`supabase/migrations/20261202000001_barfiq_schema.sql:490-500`, `20261207000001_v22_delta.sql:39-65`) on `feedingSnapshots`, `dogProfileVersions`, `recipeVersions`, and `productCompositionVersions`.
- **Media:** Mandatory client-side `<= 1200px` WebP/JPEG compression (`src/lib/imageCompression.ts`, `src/components/ui/CompressedPhotoInput.tsx`, `tests/lib/imageAndPdf.test.ts`).
- **Health & Vet PDF:** Stool score, symptom severity, medication dosage/frequency, vaccination batch/next-due date, and multi-section jsPDF export (`src/domain/vetReportPdf.ts`, `src/features/dogs/DogsAndHealthView.tsx`).
- **Community Safety & Verification:** 3-vote / admin auto-verification trigger + UI (`src/db/repositories.ts:1895-1944`, `supabase/migrations/20261202000001_barfiq_schema.sql:361-405`); unsafe community recipes hidden by default and locked behind severe warning (`src/domain/eligibilityEngine.ts:319-383`, `src/features/catalog/CatalogAndHouseholdView.tsx:454-478`).
- **Localization & GenAI Bounds:** 100% CZ/EN key parity, zero em/en-dashes, zero emojis, zero LLM/network/`Math.random()` in `src/domain/` (`tests/lib/i18n.test.ts`, `tests/domain/determinismAndGenAiBounds.test.ts`).

**Gaps**
1. **High — Cloud sync camelCase vs. snake_case mismatch & missing `syncStatus` update:** `src/db/syncEngine.ts:51` sends raw camelCase TypeScript objects from `payloadJson` directly to `client.from(item.entityTable).upsert(payload)` against snake_case PostgreSQL columns (`household_id`, `dog_id`, `created_at`, etc.). Additionally, `flushSyncQueue` (`src/db/syncEngine.ts:58-82`) deletes queue items after upload without updating the local Dexie record's `syncStatus` to `'SYNCED'`, preventing `pruneHistoricalLocalCache` (`src/db/syncEngine.ts:96-148`) from ever pruning synced >90-day records.
2. **Low — Unwired community repository methods in UI:** `BarfiqRepository.updateCommunityProductComposition` (`src/db/repositories.ts:1844`) and `BarfiqRepository.mergeDuplicateCommunityProduct` (`src/db/repositories.ts:1977`) are implemented and unit-tested, but have no UI controls in `src/features/catalog/CatalogAndHouseholdView.tsx`.

---

## Prioritized Remediation Backlog

| Priority | Item | Target Files |
| :---: | :--- | :--- |
| **P0** | Add snake_case serializer + `reserve_stock_for_plan` / `release_plan_reservations` RPC dispatch + local `syncStatus = 'SYNCED'` update in cloud sync | `src/db/syncEngine.ts`, `src/db/repositories.ts` |
| **P0** | Wire Supabase Auth session UUID via `repo.upsertExternalUser` instead of generating local `usr-*` IDs when cloud-authenticated | `src/features/auth/AuthAndConsentGate.tsx`, `src/context/AppContext.tsx` |
| **P1** | Apply `supabase/migrations/20261207000001_v22_delta.sql` to live Supabase (`zsqaekkbzlofsrlteoav`) and add `private.has_accepted_legal_consent()` to remaining operational table `WITH CHECK` policies | `supabase/migrations/` |
| **P2** | Add `CUSTOM` diet style + manual macro overrides + interactive custom meal slot editor | `src/types/domain.ts`, `src/domain/dogNeeds.ts`, `src/features/dogs/DogsAndHealthView.tsx` |
| **P3** | Add `21`-day rolling window button in `DiaryView.tsx` and UI controls for product composition v+1 & duplicate merging in `CatalogAndHouseholdView.tsx` | `src/features/diary/DiaryView.tsx`, `src/features/catalog/CatalogAndHouseholdView.tsx` |
