# Spec: BARFiq - Deterministic BARF Dog Food Planner (Web, PWA & Android)

## Objective
Build a 100% free, strictly deterministic (zero generative AI), offline-first raw dog food (BARF) diary, nutritional balance analyzer, stock/batch manager, weekly meal planner, health journal, and community product catalog for Web, PWA, and Android (Capacitor), fulfilling every requirement and Definition of Done criterion in `barfiq_product_requirements_prompt_prp_v2_0.md`.

### Core Assumptions
1. Local-first operation via IndexedDB + Dexie.js works standalone immediately without requiring live cloud credentials, and synchronizes automatically with Supabase PostgreSQL/Auth/Storage whenever `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` are configured.
2. All Czech (`cs`) and English (`en`) UI copy is maintained in `react-i18next` JSON resources (`src/i18n/locales/`), with zero em-dashes (`—` / `–`) and zero emoji icons.
3. All nutrition math is pure, deterministic, versioned (`ENGINE_VERSION = "2.0.0"`), and preserves `null` as explicit `"unknown"` rather than coercing missing values to `0`.
4. Android packaging uses Capacitor (`@capacitor/core`, `@capacitor/cli`, `@capacitor/android`) syncing `dist/` into `android/`.

## Tech Stack
- **UI & Build**: React 19, TypeScript 5, Vite 6, `react-router-dom`, `lucide-react`
- **Localization**: `i18next`, `react-i18next` (`cs` default, `en`)
- **Validation**: `zod`
- **Offline Storage**: IndexedDB via `dexie` 4 and `dexie-react-hooks`
- **Cloud Backend**: `@supabase/supabase-js` (PostgreSQL with RLS, Auth Email/Password + Google OAuth, Storage)
- **PWA & Mobile**: `vite-plugin-pwa`, `@capacitor/core`, `@capacitor/cli`, `@capacitor/android`
- **PDF Export**: `jspdf`, `jspdf-autotable`
- **Testing & Quality**: `vitest`, `@testing-library/react`, `@testing-library/user-event`, `fake-indexeddb`, `@electric-sql/pglite`, `eslint`

## Commands
- Install: `npm install`
- Dev server: `npm run dev`
- Type check: `npx tsc --noEmit`
- Unit, DB & UI tests: `npx vitest run`
- Lint: `npm run lint`
- Production Web + PWA build: `npm run build`
- Capacitor Android sync: `npx cap sync android`

## Project Structure
- `src/types/` - Shared strict TypeScript contracts and discriminated unions
- `src/validation/` - Zod schemas at user/external boundaries
- `src/data/` - Reference breed catalog, nutrient catalog, USDA raw ingredients, starter commercial products
- `src/domain/` - Pure deterministic engines (targets, two-layer nutrition, recursive safety, planner, inventory/batching, community workflow, image compression, 90-day sync policy, veterinary PDF)
- `src/db/` - Dexie 4 IndexedDB schema, local seeding, transactional offline-first repository
- `src/lib/` - Supabase client and cloud sync bridge
- `src/i18n/` - `react-i18next` setup and CZ/EN dictionaries
- `src/styles/` - AURA Light & Dark semantic CSS tokens and layout styles
- `src/components/` & `src/pages/` - Accessible, Hick's Law responsive React UI
- `supabase/` - Production PostgreSQL migrations, RLS policies, triggers, idempotent RPC, and seed SQL
- `tests/` - Domain unit tests, Dexie offline/idempotency tests, PGlite Postgres migration/RLS tests, UI flow and design compliance tests
- `documentation/` - Diataxis user and technical documentation

## Code Style
- Strict TypeScript (`strict: true`, no implicit `any`, explicit discriminated unions).
- Plain-English analogy-driven comments explaining intent and action per `elif-comments`, paired with official `Source: https://...` URLs on framework integration calls.
- AURA CSS variables only; no hardcoded ad-hoc UI colors, no emoji icons, no em-dashes.

## Testing Strategy
- **TDD (Red-Green-Refactor)** for all domain engines and offline repository logic.
- **Database verification**: Run `supabase/migrations/*.sql` + `supabase/seed.sql` directly inside real Postgres WASM (`@electric-sql/pglite`) to verify RLS household isolation, immutable `feeding_snapshots`, idempotent `stock_transactions`, and 3-user community verification triggers.
- **UI & Compliance**: React Testing Library flows covering consent gate, allergy blocking, auto-planning, feeding snapshots, community verification, plus mechanical checks for i18n parity and zero em-dashes/emojis.

## Boundaries
- **Always**: Validate untrusted inputs with Zod; run tests and typecheck before committing; enforce hard safety rules before any planning or shopping suggestion; compress images to <=1200px WebP/JPEG client-side.
- **Ask first**: Creating paid cloud projects, mutating unrelated Supabase projects, destructive git operations.
- **Never**: Commit secrets or `.env` files; treat `null` nutrient values as `0`; include `FORBIDDEN` or `CANNOT_VERIFY` items in auto-plans; alter historical `feeding_snapshots`.

## Success Criteria (PRP v2.0 Section 8)
1. Unconsented user cannot plan or log feedings until liability waiver consent is confirmed and stored in DB with version and timestamp.
2. Updating dog age, weight, life stage, BCS/MCS, or activity dynamically recalculates energy and micronutrient targets.
3. No auto-generated meal plan or shopping list ever contains a `FORBIDDEN` allergen or `CANNOT_VERIFY` incomplete-composition item.
4. Changing a dog's restrictions flags affected future meal plans (`NEEDS_REVIEW`) without mutating historical feeding snapshots.
5. Nutrition dashboard clearly displays Layer 1 micronutrient & Ca:P balances (with explicit `"unknown"` markers) and Layer 2 functional bioactive frequency alerts.
6. New community products publish immediately as `PENDING_APPROVAL` and transition to `VERIFIED_COMMUNITY` after >=3 distinct non-author user confirmations or Admin approval.
7. Uploaded photos are automatically compressed client-side to WebP/JPEG max 1200px before storage/upload.
8. Offline feeding logs deduct stock via unique idempotency keys so retries or sync replays never double-deduct stock.
