# BARFiq Continuity Ledger

## Snapshot
- 2026-12-02T13:47Z [USER] Goal: Build complete, 100% free, deterministic (zero GenAI) BARFiq Web, PWA, and Capacitor Android app per `barfiq_product_requirements_prompt_prp_v2_0.md`.
- 2026-12-02T13:55Z [USER] Primary language requirement reinforced: App must be in natural Czech (`cs` default with full Czech diacritics), with English (`en`) switch supported per PRP v2.0.
- 2026-12-02T13:55Z [CODE] Stack: React 19, TypeScript, Vite, Tailwind v4, vite-plugin-pwa, Capacitor Android, IndexedDB + Dexie.js 4, Supabase (PostgreSQL RLS, Auth, Storage), react-i18next (CZ/EN), jsPDF.
- 2026-12-02T13:55Z [CODE] Phase: Completing Phase 0 (scaffolding, icons, smoke test) and starting Phase 1 (domain TDD). (Superseded 2026-12-02T20:10Z: All Phases 0-8 complete and verified.)
- 2026-12-02T20:10Z [CODE] Status: Complete Web, Workbox PWA, and synced Capacitor 7 Android project verified (`10/10` test files / `28/28` tests, `tsc --noEmit`, `eslint .`, `vite build`, HTTP 200 preview check, `cap sync android`, Diataxis docs).

## Decisions
- 2026-12-02T13:47Z [TOOL] D001 ACTIVE: Created `WORKSPACE_SKILLS.md` mapping the React+TS+Vite+PWA+Capacitor+Dexie+Supabase stack to workspace skills.
- 2026-12-02T13:47Z [CODE] D002 ACTIVE: Resolved Brand Conflict (Rule 7.3) - `.agents/AGENTS.md` referenced absent `fantasy-brand-identity`, while workspace contains `brand-identity` (AURA: `#0A5E4E`, `#D8C08A`, `#093B33`, `#F0EDE4`, `#071B1E`, `Space Grotesk` + `Inter`) and PRP v2.0 Section 5 explicitly requires Light + Dark mode (`Světlý i tmavý režim`). Using AURA tokens for both Light and Dark mode, plus `ultimate-design-system`, `hicks-law`, `ui-ux-pro-max`, and `design-taste-frontend` ergonomics.
- 2026-12-02T13:47Z [TOOL] D003 ACTIVE: Supabase MCP checked (`list_projects`, `list_organizations`, `search_docs` succeeded). Org `vpdaythcgziobvhyvshr` already hosts 2 active unrelated projects (`ChronicleCodex`, `ObsidianGrimoire`); we do not mutate unrelated projects or incur paid project creation without explicit approval. Shipping complete production `supabase/migrations/*.sql` + `supabase/seed.sql` verified against real Postgres via `@electric-sql/pglite` and wired via `@supabase/supabase-js` with offline-first local fallback.
- 2026-12-02T13:47Z [TOOL] D004 ACTIVE: DeepL MCP checked (`get-target-languages`) and blocked by corporate Zscaler security interstitial (`api-free.deepl.com`). Per PRP v2.0 lines 31 and 136 (`překlady zajištěny pomocí LLM`), Czech (`cs`) and English (`en`) i18n JSON bundles are authored directly without em-dashes.
- 2026-12-02T13:55Z [TOOL] D005 ACTIVE: Checked user-provided Supabase identifier `e44765f0-26bb-4efc-9e0b-2f21f28eb682` via `supabase:get_project` -> returned `Invalid project ref: e44765f0-26bb-4efc-9e0b-2f21f28eb682` (Supabase MCP requires a 20-char lowercase project ref rather than a 36-char UUID, and `list_projects` only shows `ChronicleCodex` and `ObsidianGrimoire`). App supports both `.env` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`) and runtime cloud connection settings in UI alongside offline-first Dexie mode; SQL migrations are verified via PGlite and ready for immediate deployment once a 20-char project ref is supplied.

## Done (recent)
- 2026-12-02T13:47Z [TOOL] Completed read-only inspection of PRP v2.0, `.agents/AGENTS.md`, mandatory `SKILL.md` files, Supabase MCP docs, and environment toolchain (`node v24.11.1`, `npm 11.19.0`, `Android/Sdk` present).
- 2026-12-02T13:53Z [TOOL] Installed all npm dependencies (`688` packages) and scaffolded Vite, React 19, TypeScript, Tailwind v4, Vitest, PWA, and Capacitor config.
- 2026-12-02T19:45Z [CODE] Implemented Phases 1-5: FEDIAF dynamic needs, recursive `checkEligibility` safety engine, Layer 1/2 nutrition engines, recipe batching/auto-planner/shopping lists, Supabase PostgreSQL 17 RLS migration + seed (PGlite verified), client-side `<=1200px` image compression, vet PDF export, and Dexie 4 offline sync + 90-day pruner.
- 2026-12-02T20:04Z [CODE] Implemented Phases 6-7: CZ/EN localization (`cs` default), AURA Light/Dark tokens, 5-tab AppShell, all 6 feature views (Auth+Consent, Diary, Planner, Stock/Recipes, Dogs/Health, Catalog/Household), and end-to-end UI tests (`tests/ui/barfiqFlows.test.tsx`).
- 2026-12-02T20:09Z [TOOL] Completed Phase 8: verified `10/10` test files (`28/28` tests), `tsc --noEmit`, `eslint .`, zero em/en-dashes in `src/`, Workbox PWA build (`dist/sw.js`, `dist/manifest.webmanifest`), live Vite preview HTTP 200 check, native `android/` Capacitor 7 sync, and Diataxis Confluence docs (`documentation/user_documentation.md`, `documentation/technical_documentation.md`).

## Working set
- `WORKSPACE_SKILLS.md`
- `CONTINUITY.md`
- `SPEC.md`
- `IMPLEMENTATION_PLAN.md`
- `src/domain/eligibilityEngine.ts`
- `src/domain/nutritionEngine.ts`
- `src/domain/mealPlanner.ts`
- `src/db/repositories.ts`
- `supabase/migrations/20261202000001_barfiq_schema.sql`
- `documentation/user_documentation.md`
- `documentation/technical_documentation.md`
- `android/app/src/main/AndroidManifest.xml`

## Receipts
- 2026-12-02T13:37Z [TOOL] `supabase:list_projects` -> 3 existing unrelated projects (`ChronicleCodex`, `GarageFlow`, `ObsidianGrimoire`).
- 2026-12-02T13:37Z [TOOL] `deepl:get-target-languages` -> blocked by Zscaler interstitial HTML.
- 2026-12-02T13:40Z [TOOL] `supabase:search_docs` -> retrieved official Securing Your API, RLS, Storage, and `signInWithPassword` docs.
- 2026-12-02T13:51Z [TOOL] `supabase:get_project({ id: "e44765f0-26bb-4efc-9e0b-2f21f28eb682" })` -> `Invalid project ref: e44765f0-26bb-4efc-9e0b-2f21f28eb682`.
- 2026-12-02T13:53Z [TOOL] `npm install` completed with exit code 0 (`added 632 packages`, total 688).
- 2026-12-02T19:59Z [TOOL] Em/en-dash hygiene scan across `src/` -> `ZERO_EM_EN_DASHES_IN_SRC` (exit 0).
- 2026-12-02T20:04Z [TOOL] `npm test` -> `10 passed (10)` test files, `28 passed (28)` tests (includes PGlite Postgres 17 RLS/RPC/triggers + React UI E2E).
- 2026-12-02T20:06Z [TOOL] `npx tsc --noEmit; npm run lint; npm run build` -> exit 0, Workbox PWA precached 49 entries (`dist/index.html`, `dist/manifest.webmanifest`, `dist/sw.js` all verified).
- 2026-12-02T20:08Z [TOOL] Vite preview HTTP smoke check (`http://127.0.0.1:4173`) -> `PREVIEW_STATUS:200`, `HAS_TITLE:True`.
- 2026-12-02T20:08Z [TOOL] `npx cap add android; npx cap sync android` -> exit 0, 3 Android plugins synced, `android/app/src/main/AndroidManifest.xml` and `android/app/src/main/assets/public/index.html` verified.
