# BARFiq Architecture Documentation

This document captures the system-level architecture, constraints, structural boundaries, runtime flows, data ownership, deployment topology, quality scenarios, architectural decisions, and technical risks for **BARFiq** (v2.2). For module-level API details, file paths, and build commands, see `documentation/technical_documentation.md`. For end-user workflows, see `documentation/user_documentation.md`.

## 1. Overview and Goals

BARFiq is a 100% free, strictly deterministic raw dog food (BARF) diary, recursive safety checker, two-layer nutrition analyzer, inventory-driven meal planner, and household freezer stock manager delivered across Web, installable PWA, and native Android (Capacitor 7).

### Target Users and Stakeholders

- **Dog Owners and Household Members (`OWNER`, `ADMIN`, `MEMBER`):** Log daily feedings, track freezer/fridge/pantry stock, plan balanced weekly meals, and monitor dog weight, stool quality, medications, and vaccinations offline or across shared devices.
- **Veterinarians and Clinical Nutritionists (Indirect Consumers):** Receive structured, deterministic PDF summaries containing feeding history, allergen restrictions, rolling `Ca:P` and marine `EPA`/`DHA` averages, weight trends, medications, and vaccination records.
- **Community Contributors and Administrators:** Submit commercial BARF products, confirm composition accuracy (3 independent confirmations auto-verify), report label errors, and share community recipes.

### Top Quality Goals

| Priority | Quality Goal | Architectural Meaning |
| :--- | :--- | :--- |
| 1 | **Safety and Determinism** | Zero generative AI or randomness in nutritional math, allergen/intolerance blocking, ILP stock allocation, or retrospective audits. Incomplete or generic product labels (`CANNOT_VERIFY`) are strictly excluded from automatic plans. |
| 2 | **Offline-First Reliability** | Every core workflow (logging meals, checking allergies, reserving freezer stock, generating weekly plans) operates locally with zero network dependency and synchronizes idempotently on reconnect. |
| 3 | **Historical Data Integrity** | Past feeding snapshots, dog profile versions, recipe versions, and product composition versions are strictly immutable both locally (Dexie hooks) and in PostgreSQL (`BEFORE UPDATE` triggers). |
| 4 | **Multi-Tenant Privacy and Isolation** | Household data is isolated per household via PostgreSQL Row Level Security (RLS) with `OWNER`, `ADMIN`, and `MEMBER` roles and mandatory legal waiver gating before write access. |
| 5 | **Low-Bandwidth and Device Economy** | Client-side image compression (`<= 1200 px` WebP/JPEG) and a 90-day local retention window for synced logs keep device storage and Supabase free-tier usage predictable. |

## 2. Constraints and Assumptions

### Technical and Operational Constraints

- **Zero Paid AI Runtime:** Core nutrition, eligibility, planning, and audit calculations must run 100% deterministically in client-side TypeScript without LLM calls, external APIs, or `Math.random()`. Optional LLM helpers (`src/lib/i18nLanguageParser.ts`) are hard-fenced to `UI_TRANSLATION` and `LANGUAGE_PARSING` only.
- **Single Codebase Across 3 Targets:** One React 19 + TypeScript + Vite 7 application must ship simultaneously as a responsive Web app, an installable Workbox PWA, and a Capacitor 7 Android APK (`app.barfiq.mobile`).
- **Czech-First Localization:** Czech (`cs`) is the default locale with full recursive key parity in English (`en`). Corporate network restrictions blocked the DeepL MCP endpoint, so translations are maintained in-repo (`src/i18n/locales/`) and verified by automated key-parity tests.
- **Legal Waiver Gate:** Users cannot create dogs, plans, stock, or feeding logs until they accept the versioned Informed Consent and Liability Waiver (`2026-10-v2.0`).
- **Missing Data Honesty:** Unmeasured micronutrients must remain strictly `null` (`unknown`) and must never be coerced to `0`.

### Key Assumptions

- Reference nutritional data is grounded in FEDIAF 2024 guidelines and USDA FoodData Central tables bundled in-repo and seeded idempotently into Supabase.
- A single Supabase project (`zsqaekkbzlofsrlteoav`, region `eu-west-1`, PostgreSQL 17.12) serves cloud sync, authentication, and compressed media storage when configured; users without cloud credentials can still run BARFiq in local offline mode.

## 3. System Context and Scope

The diagram below shows BARFiq's black-box system boundary, human actors, and external services.

```mermaid
flowchart LR
    Owner["Dog Owner / Household Member"]
    Admin["Community / System Admin"]
    Vet["Veterinarian (PDF Reader)"]

    subgraph BARFiq["BARFiq System (Web / PWA / Android)"]
        Client["BARFiq Client App\nReact 19 + Deterministic Engines + Dexie 4"]
    end

    SupabaseAuth["Supabase Auth\nEmail/Password + Google OAuth"]
    SupabaseDB["Supabase PostgreSQL 17\nRLS + Triggers + RPCs"]
    SupabaseStorage["Supabase Storage\nbarfiq-media Bucket"]
    DeviceOS["Android / Browser Platform\nIndexedDB, Filesystem, Notifications, Share"]

    Owner -->|"Uses UI (CS/EN, Light/Dark)"| Client
    Admin -->|"Verifies products & reports"| Client
    Client -->|"Exports deterministic PDF"| Vet
    Client <-->|"Authenticates session"| SupabaseAuth
    Client <-->|"Idempotent sync & on-demand >90d history"| SupabaseDB
    Client -->|"Uploads <=1200px WebP/JPEG"| SupabaseStorage
    Client <-->|"Offline persistence & native share"| DeviceOS
```

### Scope Boundaries

- **In Scope:** Dog profile versioning, FEDIAF dynamic needs, recursive allergen/intolerance/`CANNOT_VERIFY` verification, Layer 1 (35 micronutrients including marine `EPA`/`DHA`) and Layer 2 (8 bioactive groups) tracking, ILP inventory-driven weekly planning with reservation locks, 1-5 day rotation scoring, 30-60 day retrospective corrective shopping with retail pack rounding, freezer/fridge/pantry FEFO stock, versioned recipes and batch production, health logs and veterinary PDF export, community catalog verification, and household sharing.
- **Out of Scope:** Clinical veterinary diagnosis, payment processing or paid subscriptions, real-time grocery store price scraping, and generative AI diet advice.

## 4. Solution Strategy

BARFiq uses a **Local-First Modular Monolith** architecture paired with a **Supabase BaaS (PostgreSQL 17 + Auth + Storage)** cloud backend:

1. **Pure Deterministic Domain Core (`src/domain/`):** All nutritional math, recursive safety rules, Two-Phase Primal Simplex + Branch-and-Bound ILP solver, rotation penalty scoring, retrospective auditing, and PDF generation live in pure TypeScript modules with zero database, DOM, or network dependencies. This maximizes testability, guarantees identical outputs across runs, and enforces the zero-GenAI boundary.
2. **Offline-First Local Vault (`src/db/`):** IndexedDB via Dexie.js 4 acts as the immediate read/write source of truth. Every mutation commits locally inside an atomic Dexie transaction and appends an idempotent entry to `syncQueue`, ensuring sub-second UI responsiveness even in a basement freezer room with no signal.
3. **Database-Enforced Cloud Invariants (`supabase/migrations/`):** PostgreSQL 17 enforces household isolation (RLS with InitPlan `(select auth.uid())`), row-level stock reservation locking (`SELECT ... FOR UPDATE`), idempotent stock deductions, immutable version/snapshot triggers, and 3-user community product auto-verification.
4. **Hybrid Web/PWA/Android Delivery:** Vite builds one static bundle (`dist/`). On Web/PWA, Workbox (`autoUpdate`) precaches assets for offline use. Inside native Capacitor Android (`Capacitor.isNativePlatform()`), `src/main.tsx` actively unregisters legacy service workers and clears Cache Storage on startup so APK upgrades always serve the newly bundled JS immediately.

## 5. Static Structure

The container and module breakdown separates UI presentation, state orchestration, pure deterministic engines, offline persistence, and cloud synchronization.

```mermaid
flowchart TB
    subgraph UI["Presentation Layer (src/features, src/components)"]
        Shell["AppShell (5-Tab Nav, CS/EN, Light/Dark)"]
        Views["Feature Views\nAuthAndConsentGate, DiaryView, PlannerView,\nStockAndRecipesView, DogsAndHealthView,\nCatalogAndHouseholdView"]
        Context["AppContext (Session, Consent Gate, Active Dog)"]
    end

    subgraph Domain["Pure Deterministic Domain Layer (src/domain)"]
        Needs["dogNeeds.ts\nFEDIAF MER, BARF/PREY/Monoprotein"]
        Safety["eligibilityEngine.ts\nRecursive Allergen & CANNOT_VERIFY Gate"]
        Nutrition["nutritionEngine.ts & functionalTracker.ts\nLayer 1 (35) & Layer 2 (8) Rolling Balance"]
        Planning["mealPlanner.ts, ilpSolver.ts, rotationEngine.ts\nSimplex/B&B ILP + 1-5d Rotation + Meal Slots"]
        Shopping["retrospectiveShopping.ts & recipeBatching.ts\n30-60d Audit, Pack Rounding, FEFO"]
        PDF["vetReportPdf.ts\nDeterministic jsPDF Export"]
    end

    subgraph Persistence["Offline Persistence & Sync Layer (src/db, src/lib)"]
        Repo["repositories.ts\nConsent, Role, & Atomic Transactions"]
        Dexie["barfiqDb.ts\nDexie v2 + Immutability Hooks"]
        Sync["syncEngine.ts\nIdempotent Flush + 90d Pruner"]
        Lib["imageCompression.ts, supabaseClient.ts,\ni18nLanguageParser.ts"]
    end

    subgraph Cloud["Supabase Cloud (eu-west-1)"]
        PG["PostgreSQL 17\n35 Tables, RLS, Triggers, RPCs"]
        Bucket["Storage: barfiq-media"]
    end

    Shell --> Views
    Views --> Context
    Views --> Domain
    Views --> Repo
    Repo --> Domain
    Repo --> Dexie
    Repo --> Sync
    Sync --> Lib
    Lib --> PG
    Lib --> Bucket
```

### Module Responsibilities

- **`src/domain/`:** Pure, side-effect-free calculation engines. Detailed module inventory is maintained in `documentation/technical_documentation.md`.
- **`src/db/`:** Owns Dexie v2 schema (`29` object stores), runtime immutability hooks (`IMMUTABLE_ENTITY`), repository transaction boundaries, idempotent sync flushing, and 90-day synced log pruning.
- **`src/validation/schemas.ts`:** Zod v4 input validation at all user form and import boundaries.
- **`src/data/`:** Static reference catalogs (37 breeds, 35 Layer 1 nutrients, 8 Layer 2 functional tags, 17 allergen groups, 78 bilingual raw staples, 69 commercial items).
- **`supabase/migrations/` & `supabase/seed.sql`:** Authoritative cloud DDL, RLS policies, triggers, RPCs, and idempotent reference data generated via `scripts/generate-catalog-seed.ts`.

## 6. Runtime Behavior

### Flow 1: Offline Meal Logging with Idempotent Stock Deduction and Reservation Consumption

```mermaid
sequenceDiagram
    actor User
    participant Diary as DiaryView
    participant Safety as eligibilityEngine
    participant Repo as BarfiqRepository
    participant Dexie as Dexie v2 (IndexedDB)
    participant Sync as syncEngine
    participant PG as Supabase PostgreSQL

    User->>Diary: Select stock portion & grams, click Log Feeding
    Diary->>Safety: checkEligibility(STOCK_LOT, id, dogRestrictions)
    Safety-->>Diary: SUITABLE / PREFERENCE_ONLY / CANNOT_VERIFY / FORBIDDEN
    alt FORBIDDEN or CANNOT_VERIFY
        Diary->>User: Block until explicit manual override checkbox checked
    end
    Diary->>Repo: logFeedingEvent(clientOperationId, items, ...)
    Repo->>Dexie: Single RW transaction
    Note over Dexie: 1. Deduplicate by clientOperationId<br/>2. Write feedingEvent + immutable feedingSnapshot<br/>3. Insert stockTransaction (unique idempotencyKey)<br/>4. Decrement stockLot.remainingGrams<br/>5. Mark matching stockReservation CONSUMED<br/>6. Enqueue syncQueue item
    Dexie-->>Diary: Committed locally
    Sync->>PG: RPC apply_feeding_with_stock_deduction(payload)
    alt Online & Connected
        PG-->>Sync: Idempotent ACK (no duplicate deduction)
        Sync->>Dexie: Remove syncQueue item
    else Offline or Unconfigured
        Sync->>Dexie: Increment attempts, retain in syncQueue
    end
```

### Flow 2: Inventory-Driven Weekly Meal Planning with Real-Time Reservation Locks

```mermaid
sequenceDiagram
    actor User
    participant Planner as PlannerView
    participant Repo as BarfiqRepository
    participant Safety as eligibilityEngine
    participant Rotation as rotationEngine
    participant ILP as ilpSolver (Simplex/B&B)
    participant Dexie as Dexie v2 / Postgres RPC

    User->>Planner: Click Auto-Generate 7 Days (Inventory-Only mode)
    Planner->>Repo: generateAndSaveWeeklyPlan(dogId, startDate, options)
    Repo->>Safety: Filter catalog & stock (exclude FORBIDDEN & CANNOT_VERIFY)
    Repo->>Dexie: Query unreserved stock (remainingGrams - ACTIVE locks)
    Repo->>Rotation: buildRotationPenalties(1-5d immutable snapshots)
    Repo->>ILP: solveInventoryAllocation(needs, unreservedStock, penalties, dietStyle, mealSlots)
    ILP-->>Repo: Deterministic daily slot allocations (<= AvailableStock)
    Repo->>Dexie: Atomic save mealPlan + plannedMeals + ACTIVE stockReservations
    Note over Dexie: Postgres RPC reserve_stock_for_plan locks stock_lots FOR UPDATE<br/>and throws STOCK_RESERVATION_CONFLICT if oversubscribed
    Dexie-->>Planner: Plan saved with active lock summary
```

### Flow 3: Allergy Change Invalidation

When a user adds or updates a `DogRestriction`, `BarfiqRepository` invokes `evaluatePlansAfterRestrictionChange`, which scans all future `mealPlans` for that dog and flags affected plans as `NEEDS_REVIEW` while leaving all historical `feedingSnapshots` untouched.

## 7. Data Architecture

### Storage Technologies and Ownership

| Store | Technology | Ownership and Scope |
| :--- | :--- | :--- |
| Local Vault | IndexedDB via Dexie.js 4 (`BARFiqOfflineDB`, v2) | Immediate source of truth for active user, consent, household, dogs, restrictions, stock lots, active stock reservations, recipes, plans, sync queue, and rolling 90-day synced logs. |
| Cloud Relational DB | Supabase PostgreSQL 17 (`eu-west-1`) | Durable multi-device source of truth across households, full feeding/health history (`> 90` days), community catalog verifications, and reference tables. |
| Cloud Object Storage | Supabase Storage (`barfiq-media` bucket) | Compressed (`<= 1200 px` WebP/JPEG) dog avatars, product label photos, and veterinary report attachments. |

### Immutability and Versioning Boundaries

- **Immutable Snapshot Records:** `feeding_snapshots` freeze per-meal nutrient totals, `ca_to_p_ratio`, `protein_grams_by_group`, and `entity_version_refs` at feeding time. Both Dexie `'updating'` hooks and PostgreSQL triggers reject modifications to historical content (Dexie allows `syncStatus` transitions only).
- **Append-Only Entity Versions:** `dog_profile_versions`, `recipe_versions`, and `product_composition_versions` are protected by Dexie immutability hooks and PostgreSQL `trg_*_immutable` (`prevent_immutable_version_mutation`) triggers. Edits always insert a new version (`v+1`).

### Retention and Backup Policy

- **Local 90-Day Rolling Window:** `pruneHistoricalLocalCache` deletes local `SYNCED` rows in `feedingEvents`, `feedingSnapshots`, `healthEvents`, and `weightRecords` older than `LOCAL_LOG_RETENTION_DAYS` (90 days). Records with `syncStatus = 'PENDING_UPLOAD'` are never pruned. Active dog profiles, restrictions, recipes, and current stock are retained permanently offline.
- **On-Demand Cloud History:** `fetchOlderHistoryOnline` queries Supabase for `feeding_events` and `health_events` older than 90 days when requested online.
- **Cloud Backup:** Relies on Supabase managed PostgreSQL backups; schema and reference seeds are fully reproducible from version-controlled `supabase/migrations/*.sql` and `supabase/seed.sql`.

## 8. Deployment and Infrastructure

### Environments and Delivery Topology

| Environment | Target / Artifacts | Notes |
| :--- | :--- | :--- |
| Local Development | Vite dev server (`npm run dev`), Vitest + `fake-indexeddb` + `@electric-sql/pglite` (Postgres 17 WASM) | Reads `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` from gitignored `.env.local` (or runs 100% offline without `.env.local`). |
| Web and PWA | Static bundle in `dist/` (`index.html`, `manifest.webmanifest`, `sw.js` via Workbox) | Workbox `autoUpdate` with `skipWaiting` and `clientsClaim` ensures fresh web deployments activate cleanly. |
| Native Android | Capacitor 7 project in `android/` (`app.barfiq.mobile`, Gradle 9.7.1, JDK 21) | `npm run cap:sync` copies `dist/` into `android/app/src/main/assets/public/`; Gradle `copyDebugApkToRoot` stamps `BARFiq-v<versionName>.apk`. |
| Cloud Backend | Live Supabase project `BARFiq` (`zsqaekkbzlofsrlteoav`, `eu-west-1`, PostgreSQL 17.12) | Managed via `supabase_mcp` or Supabase CLI. Migrations `barfiq_initial_schema`, `barfiq_security_and_fk_indexes`, and `catalog_nutrients_extension` are live; `20261207000001_v22_delta.sql` is PGlite-verified and queued for live application. |

### Recovery Targets (RTO / RPO)

- **Offline Client RPO:** `0` data loss for local actions (atomic IndexedDB commits; unsynced items are immune to 90-day pruning).
- **Multi-Device Sync RPO:** Dependent on device connectivity; queued idempotent operations flush automatically upon reconnect.
- **Cloud Schema RTO:** Minutes via re-applying deterministic `supabase/migrations/*.sql` and `supabase/seed.sql`.

## 9. Cross-Cutting Concerns

- **Authentication and Authorization:** Supabase Auth (Email/Password and Google OAuth) plus optional local offline profile mode. PostgreSQL RLS enforces household membership (`private.is_household_member(household_id)`) and role checks (`OWNER`, `ADMIN`, `MEMBER`) using `(select auth.uid())` InitPlan queries and explicit `TO authenticated` grants.
- **Input Validation and Security:** Zod v4 schemas (`src/validation/schemas.ts`) validate form inputs before repository writes. `src/lib/i18nLanguageParser.ts` sanitizes any optional language-parser output against HTML/script injection (OWASP LLM05) and throws `GENAI_BOUNDARY_VIOLATION` if invoked outside `UI_TRANSLATION` / `LANGUAGE_PARSING`.
- **Caching and Asset Hygiene:** Workbox precaches static web/PWA assets (`**/*.{js,css,html,svg,png,woff2}`); native Android explicitly purges any legacy SW and Cache Storage on boot (`src/main.tsx`). Images are compressed client-side to `<= 1200 px` before persistence.
- **Accessibility and Design System:** AURA brand tokens (`src/styles/tokens.css`) support Light and Dark themes with WCAG 2.1 AA contrast, 5-destination Hick's Law navigation, searchable pickers for large catalogs, SVG-only Lucide icons, and zero em/en-dashes in UI copy.
- **Error Handling:** Domain invariants fail loudly with typed error codes (`IMMUTABLE_ENTITY`, `STOCK_RESERVATION_CONFLICT`, `GENAI_BOUNDARY_VIOLATION`, `SUPABASE_NOT_CONFIGURED`). Failed sync queue items record `attempts` and `lastError` without blocking local usage.

## 10. Quality Scenarios

| Quality Attribute | Scenario | Verification Mechanism |
| :--- | :--- | :--- |
| **Determinism** | Running `generateWeeklyPlan` (ILP) or `auditFeedingHistory` twice on identical inputs produces bitwise-identical outputs with zero LLM, network, or `Math.random` usage in `src/domain/`. | Automated static scan and repeatability test in `tests/domain/determinismAndGenAiBounds.test.ts`. |
| **Allergen Safety** | A product containing a dog's allergen, incomplete composition, or generic animal derivatives is passed to auto-planning, optimization, or shopping list generation -> strictly excluded (`canAutoPlan === false`). | Automated unit and UI tests in `tests/domain/eligibilityEngine.test.ts` and `tests/ui/barfiqFlows.test.tsx`. |
| **Idempotent Offline Sync** | Replaying a feeding event with the same `clientOperationId` or `idempotencyKey` after reconnect deducts freezer stock exactly once. | Verified locally in `tests/db/offlineSyncAndRepos.test.ts` and in PostgreSQL 17 WASM in `tests/db/postgresSchema.test.ts`. |
| **Immutability** | Attempting to mutate a historical `feedingSnapshot` or entity version row raises an error locally and in PostgreSQL. | Verified via Dexie hooks (`offlineSyncAndRepos.test.ts`) and Postgres triggers (`postgresSchema.test.ts`). |
| **Localization Parity** | Every translation key in `cs.json` exists in `en.json` and vice versa, with zero em/en-dashes and zero emojis. | Automated recursive key-parity test in `tests/lib/i18n.test.ts`. |

## 11. Architectural Decisions

| ID | Status | Decision | Rationale and Consequences |
| :--- | :--- | :--- | :--- |
| **ADR-001** | Active | **Pure Deterministic TypeScript Engines (Zero GenAI in Core)** | Guarantees repeatable veterinary-grade nutrition math, zero API cost, and full offline operation. Optional LLM usage is strictly fenced to `UI_TRANSLATION` and `LANGUAGE_PARSING`. |
| **ADR-002** | Active | **Offline-First Dexie.js 4 Vault + Idempotent Supabase Sync** | Kitchen and freezer-room usage requires instant offline writes. Unique `clientOperationId` / `idempotencyKey` keys prevent duplicate stock deductions across retries. |
| **ADR-003** | Active | **In-House Two-Phase Primal Simplex + Branch-and-Bound ILP Solver** | Avoids heavy native/WASM solver dependencies and keeps inventory-constrained meal planning 100% deterministic in ~small-scale household stock problems. |
| **ADR-004** | Active | **Strict Immutability on Snapshots and Versioned Entities** | Preserves auditability for veterinary reviews and 30-60 day retrospective nutrition calculations even after recipes, product labels, or dog weights change. |
| **ADR-005** | Active | **Native Android Service Worker Unregister + Web `autoUpdate` PWA** | Resolved a real-world APK upgrade issue where Capacitor WebView served a stale cached v2.0.0 Workbox bundle instead of the upgraded v2.1.1 assets. |
| **ADR-006** | Active | **AURA Design System Tokens for Light and Dark Modes** | Supersedes absent template brand skill with workspace `brand-identity` tokens (`#0A5E4E`, `#D8C08A`, `#093B33`, `#F0EDE4`, `#071B1E`, Space Grotesk + Inter) while honoring Light/Dark parity. |
| **ADR-007** | Active | **In-Repo CZ/EN Translation Bundles with Automated Key Parity** | Chosen after corporate Zscaler blocked DeepL MCP; keeps translations deterministic, version-controlled, and validated on every test run. |

## 12. Risks and Technical Debt

| Risk / Debt Item | Impact | Current Mitigation / Next Step |
| :--- | :--- | :--- |
| **Pending Live Cloud Migration (`20261207000001_v22_delta.sql`)** | Live Supabase project `zsqaekkbzlofsrlteoav` currently runs the first 3 migrations; v2.2 cloud columns (`stock_reservations`, `epa_mg`/`dha_mg`, `diet_style`, version triggers) are not yet applied remotely. | Migration is fully verified against PostgreSQL 17 WASM (`PGlite`). Apply to `zsqaekkbzlofsrlteoav` via `supabase_mcp:apply_migration` upon user confirmation. |
| **Android APK Version Stamp Alignment** | `package.json` and `android/app/build.gradle` are currently stamped `2.1.1` (`versionCode 211`) while the codebase implements v2.2 Delta features. | Bump to `2.2.0` (`versionCode 220`), run `npm run cap:sync`, and build a fresh release/debug APK when cutting the v2.2 Android release. |
| **Unverifiable Commercial Labels (62 of 69 Imported Items)** | Products with vague manufacturer labels are marked `CANNOT_VERIFY` and excluded from auto-plans, reducing automatic variety for users relying solely on commercial mixes. | Intentional safety-first trade-off. Users can submit verified ingredient breakdowns via the 3-user community verification workflow. |
| **Client-Side ILP Scale Bound** | Custom TypeScript Simplex + Branch-and-Bound is fast for typical household stock (tens of lots), but very large stock catalogs could increase solve time. | Pre-filtering to eligible, unreserved stock lots bounds the problem size; monitor solve latency if household inventories exceed 100+ active lots. |
| **Sync Conflict Resolution Simplicity** | Current `syncQueue` uses ordered upsert/RPC replay with idempotency keys rather than field-level CRDT merging for concurrent multi-device edits to the same non-versioned record. | Critical records (feeding snapshots, versions, stock movements, reservations) are immutable or RPC-locked (`FOR UPDATE`); acceptable for household-scale concurrency. |

## 13. Glossary

| Term | Definition |
| :--- | :--- |
| **BARF** | Biologically Appropriate Raw Food — a raw feeding model for dogs balancing muscle meat, raw meaty bones, liver, secreting organs, and optional plant/functional components. |
| **BCS / MCS** | Body Condition Score (1-9 scale) and Muscle Condition Score used to adjust daily energy targets. |
| **CANNOT_VERIFY** | Hard safety verdict assigned to foods with incomplete composition data or generic animal derivatives; strictly excluded from automatic meal plans. |
| **EPA / DHA** | Marine long-chain Omega-3 fatty acids (eicosapentaenoic and docosahexaenoic acid) tracked separately from plant ALA. |
| **FEDIAF** | European Pet Food Industry Federation nutritional guidelines used for deterministic MER and micronutrient reference ranges. |
| **FEFO** | First-Expired, First-Out inventory ordering used for freezer, fridge, and pantry stock lots. |
| **ILP** | Integer Linear Programming — deterministic optimization used by `ilpSolver.ts` to allocate unreserved home stock without exceeding available grams. |
| **MER / RER** | Maintenance Energy Requirement and Resting Energy Requirement (`70 * weightKg^0.75`). |
| **PREY 80/10/10** | Raw feeding model consisting of 80% muscle meat, 10% raw meaty bone, 5% liver, 5% secreting organ, and 0% plant matter. |
| **RLS** | PostgreSQL Row Level Security enforcing per-household data isolation at the database layer. |

## Document History

| Version | Date (YYYY-MM-DD) | Author / Contributor | Description of Changes |
| :--- | :--- | :--- | :--- |
| 1.0.0 | 2026-12-22 | Vojtech Sildberger | Initial architecture documentation covering BARFiq v2.2 system context, C4 container structure, runtime sequence flows, data ownership, deployment topology, quality scenarios, ADRs, risks, and domain glossary |
