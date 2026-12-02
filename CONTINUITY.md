# BARFiq Continuity Ledger

## Snapshot
- 2026-12-02T13:47Z [USER] Goal: Build complete, 100% free, deterministic (zero GenAI) BARFiq Web, PWA, and Capacitor Android app per `barfiq_product_requirements_prompt_prp_v2_0.md`.
- 2026-12-02T13:47Z [CODE] Stack: React 19, TypeScript, Vite, vite-plugin-pwa, Capacitor Android, IndexedDB + Dexie.js 4, Supabase (PostgreSQL RLS, Auth, Storage), react-i18next (CZ/EN), jsPDF.
- 2026-12-02T13:47Z [CODE] Phase: Starting Phase 1 (Governance files, Vite/React/Vitest/PWA/Capacitor scaffolding).

## Decisions
- 2026-12-02T13:47Z [TOOL] D001 ACTIVE: Created `WORKSPACE_SKILLS.md` mapping the React+TS+Vite+PWA+Capacitor+Dexie+Supabase stack to workspace skills.
- 2026-12-02T13:47Z [CODE] D002 ACTIVE: Resolved Brand Conflict (Rule 7.3) - `.agents/AGENTS.md` referenced absent `fantasy-brand-identity`, while workspace contains `brand-identity` (AURA: `#0A5E4E`, `#D8C08A`, `#093B33`, `#F0EDE4`, `#071B1E`, `Space Grotesk` + `Inter`) and PRP v2.0 Section 5 explicitly requires Light + Dark mode (`Svetly i tmavy rezim`). Using AURA tokens for both Light and Dark mode, plus `ultimate-design-system`, `hicks-law`, `ui-ux-pro-max`, and `design-taste-frontend` ergonomics.
- 2026-12-02T13:47Z [TOOL] D003 ACTIVE: Supabase MCP checked (`list_projects`, `list_organizations`, `search_docs` succeeded). Org `vpdaythcgziobvhyvshr` already hosts 2 active unrelated projects (`ChronicleCodex`, `ObsidianGrimoire`); we do not mutate unrelated projects or incur paid project creation without explicit approval. Shipping complete production `supabase/migrations/*.sql` + `supabase/seed.sql` verified against real Postgres via `@electric-sql/pglite` and wired via `@supabase/supabase-js` with offline-first local fallback.
- 2026-12-02T13:47Z [TOOL] D004 ACTIVE: DeepL MCP checked (`get-target-languages`) and blocked by corporate Zscaler security interstitial (`api-free.deepl.com`). Per PRP v2.0 lines 31 and 136 (`preklady zajisteny pomoci LLM`), Czech (`cs`) and English (`en`) i18n JSON bundles are authored directly without em-dashes.

## Done (recent)
- 2026-12-02T13:47Z [TOOL] Completed read-only inspection of PRP v2.0, `.agents/AGENTS.md`, mandatory `SKILL.md` files, Supabase MCP docs, and environment toolchain (`node v24.11.1`, `npm 11.19.0`, `Android/Sdk` present).

## Working set
- `WORKSPACE_SKILLS.md`
- `CONTINUITY.md`
- `SPEC.md`
- `IMPLEMENTATION_PLAN.md`
- `barfiq_product_requirements_prompt_prp_v2_0.md`

## Receipts
- 2026-12-02T13:37Z [TOOL] `supabase:list_projects` -> 3 existing unrelated projects (`ChronicleCodex`, `GarageFlow`, `ObsidianGrimoire`).
- 2026-12-02T13:37Z [TOOL] `deepl:get-target-languages` -> blocked by Zscaler interstitial HTML.
- 2026-12-02T13:40Z [TOOL] `supabase:search_docs` -> retrieved official Securing Your API, RLS, Storage, and `signInWithPassword` docs.
