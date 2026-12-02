# Workspace Skills

Last updated: 2026-12-02

## Tech stack

- Frontend UI: React 19 + TypeScript + Vite + Tailwind CSS v4 [USER] - `barfiq_product_requirements_prompt_prp_v2_0.md` §5
- Localization: `react-i18next` + `i18next` (CZ default, EN full parity) [USER] - `barfiq_product_requirements_prompt_prp_v2_0.md` §5
- Web / PWA / Mobile: `vite-plugin-pwa` (Workbox) + Capacitor Android (`@capacitor/core`, `@capacitor/android`) [USER] - `barfiq_product_requirements_prompt_prp_v2_0.md` §5
- Local Persistence: IndexedDB + Dexie.js 4 (`dexie`, `dexie-react-hooks`) with idempotent sync queue and 90-day log retention [USER] - `barfiq_product_requirements_prompt_prp_v2_0.md` §5
- Cloud Backend: Supabase (PostgreSQL 17 with RLS, Auth Email/Password + Google OAuth, Storage with client-side compression) [USER] - `barfiq_product_requirements_prompt_prp_v2_0.md` §5
- Validation & Reports: `zod`, `jspdf`, `lucide-react` [CODE] - `package.json`
- Testing: Vitest, React Testing Library, `fake-indexeddb`, `@electric-sql/pglite` [CODE] - `package.json`

## Always-on skills

| Skill | Why for this stack |
|---|---|
| `brand-identity` | Enforces AURA color tokens (`#0A5E4E`, `#D8C08A`, `#093B33`, `#F0EDE4`, `#071B1E`), Space Grotesk + Inter typography, and Light/Dark surfaces across React UI |
| `test-driven-development` | Guarantees strict determinism for FEDIAF nutrition math, recursive allergen checks, and idempotent offline stock deductions |
| `elif-comments` | Maintains plain-English analogy-driven rationale comments across all TypeScript, SQL, and config files |
| `incremental-implementation` | Keeps multi-module BARFiq changes verifiable in thin vertical slices |
| `git-workflow-and-versioning` | Enforces atomic Conventional Commits and clean git history |
| `source-driven-development` | Grounds React, Dexie 4, Supabase RLS, Vite PWA, and Capacitor API usage in official documentation |
| `security-and-hardening` | Protects auth sessions, household RLS isolation, Zod input boundaries, and file uploads |

## Stack-specific skills

| Skill | Apply when | Why |
|---|---|---|
| `supabase` | Writing Supabase client auth/storage integrations or RLS migrations | Enforces current Supabase security checklist (`TO authenticated`, `WITH CHECK`, storage upsert policies) |
| `supabase-postgres-best-practices` | Designing PostgreSQL tables, FK indexes, triggers, or RPCs | Ensures InitPlan `(select auth.uid())` RLS performance and zero missing FK indexes |
| `api-and-interface-design` | Defining domain contracts, repository interfaces, or TypeScript unions | Keeps contracts explicit, additive, and strongly typed |
| `ultimate-design-system` | Building or reviewing UI screens, tactile micro-interactions, or accessibility | Enforces WCAG 2.1 AA contrast, `<300ms` snappy transitions, and reduced-motion support |
| `hicks-law` | Designing navigation, onboarding steps, forms, or search pickers | Caps primary navigation at 5 items and requires instant search for `n > 7` lists |
| `ui-ux-pro-max` | Designing responsive layouts, forms, charts, and touch targets | Enforces `>=44px` targets, chart table alternatives, and SVG-only icons |
| `minimalist-ui` | Structuring dashboards, tables, and nutrition cards | Keeps high-data BARF views clean and readable without visual clutter |
| `frontend-design` | Establishing layout hierarchy and copy voice | Prevents generic templates and keeps UI language functional |
| `design-taste-frontend` | Auditing visual polish and copy hygiene | Enforces zero em-dashes, consistent corner radii, and Light/Dark parity |
| `copywriting` | Authoring onboarding, consent, empty states, and CTA labels | Keeps CZ/EN UI text direct, clear, and action-oriented |
| `spec-driven-development` | Starting major features or architectural specs | Maintains living `SPEC.md` with testable acceptance criteria |
| `planning-and-task-breakdown` | Tracking vertical phases and checkpoints | Keeps `IMPLEMENTATION_PLAN.md` ordered by dependency |
| `code-review-and-quality` | Reviewing slices before commits and final completion | Multi-axis review across correctness, readability, architecture, security, performance |
| `git-commit` | Creating conventional commits | Ensures atomic, well-scoped commit messages |
| `documentation-writer` | Completing tasks before final commit | Maintains Confluence-ready Diataxis docs in `documentation/` |

## Change log

| Date | Change | Reason |
|---|---|---|
| 2026-12-02 | Created | Initial stack analysis from PRP v2.0 and workspace `.agents/skills` inventory (superseding absent `fantasy-brand-identity` with workspace `brand-identity`) |
