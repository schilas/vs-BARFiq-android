# Workspace Skills

Last updated: 2026-12-02

## Tech stack

- Frontend: React 19 + TypeScript 5 + Vite 6 [USER] - `barfiq_product_requirements_prompt_prp_v2_0.md` Section 5 & user prompt
- Routing & Validation: react-router-dom + Zod [USER] - client deep-linking & boundary validation
- Styling & Icons: CSS Custom Properties (AURA Light & Dark tokens) + lucide-react [USER] - PRP Section 5 & `brand-identity`
- Localization: i18next + react-i18next (CZ & EN) [USER] - PRP Section 5
- Web / PWA / Mobile: vite-plugin-pwa (Workbox SW + Manifest) + Capacitor Android (`@capacitor/core`, `@capacitor/android`) [USER] - PRP Section 5
- Local Offline Database: IndexedDB + Dexie.js 4 (`dexie`, `dexie-react-hooks`) [USER] - PRP Section 5
- Cloud Backend & Storage: Supabase (PostgreSQL + RLS, Auth, Storage) via `@supabase/supabase-js` [USER] - PRP Section 5 & Supabase MCP verified
- PDF Export: jsPDF + jspdf-autotable [USER] - PRP Section 4.6 veterinary PDF report
- Testing: Vitest + Testing Library + fake-indexeddb + `@electric-sql/pglite` [CODE] - TDD & real Postgres migration verification

## Always-on skills

| Skill | Why for this stack |
|---|---|
| brand-identity | Governs AURA color tokens (`#0A5E4E`, `#D8C08A`, `#093B33`, `#F0EDE4`, `#071B1E`), `Space Grotesk` + `Inter`, and light/dark UI contrast |
| spec-driven-development | Grounds greenfield architecture in `SPEC.md` and PRP v2.0 acceptance criteria |
| planning-and-task-breakdown | Structures phased vertical slices in `IMPLEMENTATION_PLAN.md` |
| incremental-implementation | Enforces thin verified slices with clean builds and tests at every step |
| source-driven-development | Requires official documentation verification and citations for React, Dexie, Supabase, Capacitor, and Vite PWA |
| api-and-interface-design | Enforces strict TypeScript contracts, discriminated unions, and boundary validation |
| security-and-hardening | Governs Supabase RLS, Zod input validation, upload MIME/size caps, and secret hygiene |
| git-workflow-and-versioning | Enforces atomic Conventional Commits and clean repository history |
| test-driven-development | Enforces Red-Green-Refactor for deterministic nutrition, safety, planner, and offline sync engines |
| elif-comments | Adds plain-English analogy-driven rationale comments across source files |
| code-review-and-quality | Enforces five-axis quality gate before completion |
| documentation-writer | Maintains Diataxis Confluence-ready `documentation/user_documentation.md` and `documentation/technical_documentation.md` |

## Stack-specific skills

| Skill | Apply when | Why |
|---|---|---|
| supabase | Writing Supabase migrations, RLS policies, Auth, or Storage integrations | Enforces `TO authenticated`, `WITH CHECK`, explicit `GRANT`s, and Storage upsert policies |
| supabase-postgres-best-practices | Designing PostgreSQL tables, FK indexes, triggers, and RLS queries | Enforces `(select auth.uid())` InitPlan caching and FK indexing |
| ultimate-design-system | Designing UI layout, Bento grids, motion, and accessibility | Enforces Hick's Law, tactile `<300ms` transitions, and WCAG 2.1 AA |
| ui-ux-pro-max | Building responsive UI components, forms, navigation, and charts | Enforces `>=44px` touch targets, form labels, and non-color indicators |
| hicks-law | Designing navigation, forms, and searchable breed/ingredient selectors | Enforces <=5 top-level nav items and search for `n > 7` |
| minimalist-ui | Structuring clean dashboard cards and data tables | Prevents visual clutter and excessive nesting |
| frontend-design | Establishing creative direction and clear user-side copy | Ensures functional, non-templated UI |
| design-taste-frontend | Auditing UI aesthetics, copy, and zero-em-dash / zero-emoji discipline | Prevents AI slop patterns and enforces dual-mode consistency |
| copywriting | Writing onboarding, legal consent, and CTA microcopy | Keeps actions concrete, clear, and honest |
| git-commit | Creating Conventional Commits after each verified slice | Keeps commit messages clear and semantic |

## Change log

| Date | Change | Reason |
|---|---|---|
| 2026-12-02 | Created | Initial stack analysis from PRP v2.0 and workspace skills inventory |
