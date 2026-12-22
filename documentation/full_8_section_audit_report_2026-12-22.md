# BARFiq Full-Repository 8-Section Audit Report

- **Date:** 2026-12-22
- **Repository:** `c:\Users\cznvosi\Development\vs-BARFiq-android`
- **Audit Mode:** Read-only code, architecture, security, infrastructure, AI safety, performance, testing, accessibility, and UX audit across all 8 `code-review` rubrics
- **Tech Stack:** React 19, TypeScript, Vite 7, Tailwind CSS v4, Dexie 4 (IndexedDB), Supabase (PostgreSQL 17 RLS + Auth + Storage), Workbox PWA (`vite-plugin-pwa`), Capacitor 7 Android, `react-i18next` (CZ/EN), `jsPDF`, Vitest + React Testing Library + PGlite
- **Exclusions:** `node_modules/`, `dist/`, `build/`, `.gradle/`, `graphify-out/`, and generated Capacitor web assets (`android/app/src/main/assets/public/`, `android/capacitor-cordova-android-plugins/`)

---

## Executive Summary

| Section | Critical | High | Medium | Low | Top Risk |
| :--- | :---: | :---: | :---: | :---: | :--- |
| 1. `security` | 0 | 3 | 3 | 2 | RLS self-verification bypass on `catalog_items` & `ADMIN` -> `OWNER` household privilege escalation |
| 2. `cybersecurity` | 0 | 1 | 3 | 1 | Android `android:allowBackup="true"` exposes local Supabase JWTs & IndexedDB health DB |
| 3. `ai-llm-safety` | 0 | 0 | 0 | 1 | N/A in active runtime (100% deterministic); dormant `runBoundedLanguageTask` lacks length/timeout caps |
| 4. `code-quality` | 1 | 3 | 6 | 2 | `feedingSnapshots` never enqueued for cloud sync yet stamped `SYNCED` (silent permanent loss on 90d prune) |
| 5. `performance` | 0 | 3 | 6 | 1 | 1.47 MB unsplit entry bundle; `flushSyncQueue` lacks concurrency mutex & offline early-exit |
| 6. `testing` | 0 | 3 | 4 | 2 | RLS policies only regex-checked in `pg_policies` (never runtime-executed under `authenticated` role) |
| 7. `accessibility` | 2 (Blocker) | 4 (Major) | 4 (Minor) | 0 | Invisible `1.00:1` nav focus ring in Light Mode & `1.17:1–2.48:1` text contrast failures in Dark Mode |
| 8. `usability-ux` | 1 (Blocker) | 4 (Major) | 3 (Minor) | 0 | `SearchableSelect` visual-vs-state desync can log the wrong food item in `DiaryView` |

### Top 5 Highest-Impact Blockers Across All Sections

1. **`CQ-1` (Critical — Data Loss):** `feedingSnapshots` are never enqueued in `syncQueue` yet stamped `SYNCED` when `feeding_events` syncs, causing `pruneHistoricalLocalCache` to permanently delete unsynced nutrition snapshots after 90 days.
2. **`SEC-1`, `SEC-2`, `SEC-3` (High — Cloud Authorization):** PostgREST RLS allows any creator to self-verify `catalog_items` (bypassing allergy/nutrient review), insert arbitrary `product_composition_versions` on other users' verified products, and allows a household `ADMIN` to promote themselves to `OWNER` and delete the original `OWNER`.
3. **`UX-1` (Blocker — Pet Safety / Data Accuracy):** `SearchableSelect` filters `<option>` elements without syncing React `value`, allowing a user to visually see one food while logging a different food in `DiaryView`.
4. **`A11Y-1` & `A11Y-2` (Blocker — WCAG 2.2 AA Failure):** Navigation focus outlines have `1.00:1` contrast in Light Mode, and Dark Mode foreground status/accent/error text drops to `1.17:1–2.48:1`.
5. **`CYB-1` (High — Mobile Data Exposure):** `android:allowBackup="true"` allows ADB/cloud backup extraction of Capacitor WebView `localStorage` (Supabase refresh JWTs) and IndexedDB health/vet records.

---

## 1. `security` (Application Security / OWASP Top 10)

### Verified Findings

#### [SEC-1] High — RLS Bypass of Community Product Verification (`catalog_items` Self-Verification via `UPDATE`)
- **OWASP / CWE:** OWASP A01:2021 Broken Access Control / CWE-863 (Incorrect Authorization), CWE-915 (Mass Assignment)
- **CVSS-Style Reasoning:** Network-exploitable by any authenticated user (`PR:L`), no user interaction, compromises global community safety verification integrity (`I:H`).
- **Location:** `supabase/migrations/20261202000001_barfiq_schema.sql:850-852`
- **Excerpt:**
  ```sql
  create policy "catalog_items_update_owner_or_admin" on public.catalog_items for update to authenticated
    using ((select auth.uid()) = created_by_user_id or private.is_system_admin())
    with check ((select auth.uid()) = created_by_user_id or private.is_system_admin());
  ```
- **Concrete Exploit Scenario:** Although `catalog_items_insert_auth` (line 846) forces `verification_status = 'PENDING_REVIEW'` on insert and `handle_community_verification()` (lines 364-396) prevents self-voting via `community_verifications`, the `UPDATE` policy permits the creator (`auth.uid() = created_by_user_id`) to update **any column** on their own row. An attacker inserts a commercial BARF product with omitted allergens or falsified nutrients and immediately sends `PATCH /rest/v1/catalog_items?id=eq.<id>` setting `verification_status = 'VERIFIED'`, `confirmation_count = 3`, and `is_unverifiable = false`, bypassing the 3-vote / admin safety gate for all households.
- **Concrete Fix:** Add a `BEFORE UPDATE` trigger rejecting non-admin mutations to governance columns (allowing internal trigger updates via a transaction-local GUC or `SECURITY DEFINER` context):
  ```sql
  create or replace function private.guard_catalog_item_governance()
  returns trigger language plpgsql security definer set search_path = '' as $$
  begin
    if not private.is_system_admin()
       and current_setting('barfiq.internal_verification', true) is distinct from 'on' then
      if new.verification_status is distinct from old.verification_status
         or new.confirmation_count is distinct from old.confirmation_count
         or new.verified_by_admin_user_id is distinct from old.verified_by_admin_user_id
         or new.merged_into_catalog_item_id is distinct from old.merged_into_catalog_item_id then
        raise exception 'Only system admins or verification triggers may alter verification state';
      end if;
    end if;
    return new;
  end;
  $$;
  ```
- **Prevention Note:** Never rely solely on row-level `UPDATE` RLS when a table mixes user-editable metadata with system-governed trust/moderation columns.

#### [SEC-2] High — Household Privilege Escalation (`ADMIN` Can Promote Self to `OWNER` or Delete `OWNER`)
- **OWASP / CWE:** OWASP A01:2021 Broken Access Control / CWE-269 (Improper Privilege Management)
- **CVSS-Style Reasoning:** Any invited household `ADMIN` can escalate privileges and take full control of another user's household (`PR:L`, `I:H`, `A:H`).
- **Location:** `supabase/migrations/20261202000001_barfiq_schema.sql:761-763` (client-only check at `src/db/repositories.ts:418-428`)
- **Excerpt:**
  ```sql
  create policy "members_manage_owner_admin" on public.household_members for all to authenticated
    using (private.is_household_member(household_id, array['OWNER', 'ADMIN']))
    with check (private.is_household_member(household_id, array['OWNER', 'ADMIN']));
  ```
- **Concrete Exploit Scenario:** A household `ADMIN` satisfies `private.is_household_member(household_id, array['OWNER', 'ADMIN'])` for `ALL` operations with no check on target or new `role`. Via PostgREST, an `ADMIN` sends `PATCH` on their own row setting `role = 'OWNER'` and `DELETE` on the original `OWNER`'s row, hijacking the household. (`repositories.ts:424-428` enforces `['OWNER']` only client-side and also omits verifying `targetMember.householdId === householdId`.)
- **Concrete Fix:** Split `members_manage_owner_admin` by role:
  ```sql
  drop policy if exists "members_manage_owner_admin" on public.household_members;

  create policy "members_manage_owner" on public.household_members for all to authenticated
    using (private.is_household_member(household_id, array['OWNER']))
    with check (private.is_household_member(household_id, array['OWNER']));

  create policy "members_manage_admin_members_only" on public.household_members for all to authenticated
    using (private.is_household_member(household_id, array['ADMIN']) and role = 'MEMBER')
    with check (private.is_household_member(household_id, array['ADMIN']) and role = 'MEMBER');
  ```
  Also verify `target.householdId === householdId` before `this.db.householdMembers.update(...)` in `src/db/repositories.ts:424-428`.
- **Prevention Note:** Enforce role hierarchy constraints in PostgreSQL RLS, never solely in client repository methods.

#### [SEC-3] High — Arbitrary Composition Injection into Verified Community Products (`product_composition_versions` RLS)
- **OWASP / CWE:** OWASP A01:2021 Broken Access Control / CWE-639 (Authorization Bypass Through User-Controlled Key)
- **CVSS-Style Reasoning:** Any authenticated user can attach malicious composition versions to any shared commercial product (`I:H`).
- **Location:** `supabase/migrations/20261202000001_barfiq_schema.sql:858-859`
- **Excerpt:**
  ```sql
  create policy "prod_comp_insert_auth" on public.product_composition_versions for insert to authenticated
    with check ((select auth.uid()) = created_by_user_id);
  ```
- **Concrete Exploit Scenario:** Any authenticated user can insert a new `product_composition_versions` row (`version_number = 2`) referencing any existing `catalog_item_id` (including system-seeded or admin-verified products owned by others) without ownership/admin verification and without resetting `catalog_items.verification_status` to `PENDING_REVIEW`. Because all users read `product_composition_versions` (`prod_comp_read_all`, line 854-855), an attacker can poison allergen/nutrient declarations on trusted products.
- **Concrete Fix:** Restrict `prod_comp_insert_auth` to the parent item's creator or a system admin, and reset `catalog_items.verification_status = 'PENDING_REVIEW'` via trigger whenever a non-admin adds a new version:
  ```sql
  create policy "prod_comp_insert_auth" on public.product_composition_versions for insert to authenticated
    with check (
      (select auth.uid()) = created_by_user_id
      and exists (
        select 1 from public.catalog_items ci
        where ci.id = catalog_item_id
          and (ci.created_by_user_id = (select auth.uid()) or private.is_system_admin())
      )
    );
  ```
- **Prevention Note:** Child version tables must enforce parent ownership/authorization in `WITH CHECK`.

#### [SEC-4] Medium — Arbitrary Runtime Supabase URL Override Enables Credential & Health Data Exfiltration
- **OWASP / CWE:** OWASP A07:2021 Identification and Authentication Failures / CWE-20 (Improper Input Validation), CWE-601
- **Location:** `src/lib/supabaseClient.ts:32-39`, `src/features/catalog/CatalogAndHouseholdView.tsx:218-228, 872-890`
- **Excerpt:**
  ```ts
  if (
    typeof parsed.url === 'string' &&
    parsed.url.startsWith('https://') &&
    typeof parsed.publishableKey === 'string' &&
    parsed.publishableKey.length >= 16
  ) {
    return { url: parsed.url.trim(), publishableKey: parsed.publishableKey.trim() };
  }
  ```
- **Concrete Exploit Scenario:** When `VITE_SUPABASE_URL` is not baked in at build time, `getSupabaseConfig()` accepts any `https://` URL stored in `localStorage` (`barfiq_supabase_runtime_config_v1`) without hostname allowlisting. If a user is socially engineered into pasting an attacker's URL into the Cloud Config form (or `localStorage` is tampered with), `signInWithPassword()` transmits plaintext credentials and `flushSyncQueue()` exfiltrates all dog/health/user records to the attacker's HTTPS endpoint.
- **Concrete Fix:** Parse via `new URL(...)` and enforce strict Supabase hostname validation in both `saveSupabaseRuntimeConfig()` and `getSupabaseConfig()`:
  ```ts
  function isAllowedSupabaseUrl(raw: string): boolean {
    try {
      const u = new URL(raw.trim());
      return u.protocol === 'https:' && /^[a-z0-9]{20}\.supabase\.co$/i.test(u.hostname);
    } catch {
      return false;
    }
  }
  ```
  Disable runtime overrides in production builds where `VITE_SUPABASE_URL` is intended to be fixed.

#### [SEC-5] Medium — Weak PRNG (`Math.random`) Invite Codes & Missing `invitedEmail` Binding
- **OWASP / CWE:** OWASP A02:2021 Cryptographic Failures / CWE-338 (Weak PRNG) & CWE-863 (Missing Email Check)
- **Location:** `src/db/repositories.ts:375` and `src/db/repositories.ts:386-416`
- **Excerpt:**
  ```ts
  inviteCode: `BARF-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
  ```
  ```ts
  async acceptInvitation(inviteCode: string, user: AppUser): Promise<HouseholdMember> {
    const invite = await this.db.invitations.where('inviteCode').equals(inviteCode.trim().toUpperCase()).first();
    if (!invite || invite.status !== 'PENDING') {
      throw new Error('Neplatný nebo již použitý zvací kód.');
    }
  ```
- **Concrete Exploit Scenario:** Invite codes use non-cryptographic `Math.random()` (~31 bits of entropy), never expire, and `acceptInvitation()` never verifies `user.email.trim().toLowerCase() === invite.invitedEmail.trim().toLowerCase()`. Any user who guesses or intercepts a code can join with `ADMIN` or `MEMBER` privileges.
- **Concrete Fix:** Generate >=128-bit tokens via `crypto.getRandomValues(new Uint8Array(16))`, add an `expires_at` timestamp (e.g., 7 days), and redeem invitations server-side via a `SECURITY DEFINER` RPC validating `lower(auth.jwt() ->> 'email') = lower(invited_email)` and `expires_at > now()`.

#### [SEC-6] Medium — Missing Content Security Policy (CSP) in Web / Capacitor WebView Entrypoint
- **OWASP / CWE:** OWASP A05:2021 Security Misconfiguration / CWE-693 (Protection Mechanism Failure)
- **Location:** `index.html:1-16`
- **Concrete Exploit Scenario:** Without a CSP, any future XSS or third-party script compromise inside the PWA or Capacitor Android WebView can read Supabase JWTs from `localStorage` (`src/lib/supabaseClient.ts:76-82`) and exfiltrate IndexedDB health records to arbitrary origins.
- **Concrete Fix:** Add a strict CSP `<meta>` tag in `index.html` (and matching HTTP response headers on web hosting):
  ```html
  <meta
    http-equiv="Content-Security-Policy"
    content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://*.supabase.co; connect-src 'self' https://*.supabase.co wss://*.supabase.co; object-src 'none'; base-uri 'self';"
  />
  ```

#### [SEC-7] Low — Audit Trail Attribution Spoofing & Cascade Deletion of "Immutable" `feeding_snapshots`
- **OWASP / CWE:** OWASP A04:2021 Insecure Design / CWE-285
- **Location:** `supabase/migrations/20261202000001_barfiq_schema.sql:464, 551-598, 796-799`
- **Concrete Exploit Scenario:**
  1. `feeding_snapshots` blocks `UPDATE` via trigger and omits a `DELETE` RLS policy, but `feeding_events` allows `DELETE` via `FOR ALL`, which cascade-deletes the linked `feeding_snapshots` row (`on delete cascade`, line 464).
  2. `feeding_events_household_access` and `apply_feeding_with_stock_deduction` (lines 551-598) do not enforce `logged_by_user_id = (select auth.uid())` / `p_user_id = (select auth.uid())`, allowing a household member to attribute logs to another user's UUID.
- **Concrete Fix:** Remove `DELETE` from `feeding_events` RLS (or change FK to `on delete restrict`), enforce `logged_by_user_id = (select auth.uid())` in `WITH CHECK`, and derive `auth.uid()` directly inside `apply_feeding_with_stock_deduction`.

#### [SEC-8] Low — Incomplete Legal Consent RLS Parity (`planned_meals`, `storage_locations`)
- **OWASP / CWE:** OWASP A01:2021 Broken Access Control / CWE-863
- **Location:** `supabase/migrations/20261202000001_barfiq_schema.sql:791-794, 809-812` (omitted from `supabase/migrations/20261222000001_rls_consent_and_custom_diet.sql`)
- **Concrete Exploit Scenario:** An authenticated household member who has not accepted the current legal waiver can still write to `planned_meals` and `storage_locations` via PostgREST. (Client-side `repositories.ts` also omits `requireLegalConsent` on `updateShoppingItem` at lines 1785-1793 and community writes at lines 1873-2078; `mergeDuplicateCommunityProduct` at lines 2062-2078 does not verify `isSystemAdmin`.)
- **Concrete Fix:** Add `and private.has_accepted_legal_consent()` to both policies' `WITH CHECK` clauses and enforce `requireLegalConsent` / admin checks consistently in `repositories.ts`.

### Verified Positive Controls
- **Zero DOM XSS sinks:** No `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `document.write`, `eval`, `new Function`, or `window.open` across `src/` or `scripts/`.
- **Safe PDF generation (`src/domain/vetReportPdf.ts:40-46, 276`):** Uses `jsPDF` text APIs with ASCII/Latin-1 normalization (`toPdfSafeText`) and filename sanitization (`replace(/[^a-zA-Z0-9_-]/g, '_')`).
- **Image sanitization (`src/lib/imageCompression.ts:34-144`):** Re-encodes uploads via `<canvas>` (`toBlob`), stripping EXIF metadata and polyglots (note: add post-compression check against the 2 MB bucket cap `2097152` at `20261202000001_barfiq_schema.sql:916`).
- **Hardened `SECURITY DEFINER` helpers:** All `private.*` SQL helpers set `set search_path = ''` with `revoke all ... from public`.

### Prioritized Remediation Checklist (`security`)
1. Lock `catalog_items` governance columns (`SEC-1`).
2. Split `household_members` RLS by `OWNER` vs `ADMIN` (`SEC-2`).
3. Gate `product_composition_versions` inserts + reset verification on non-admin edits (`SEC-3`).
4. Enforce Supabase hostname allowlist (`SEC-4`) and CSPRNG + email-bound invites (`SEC-5`).
5. Add CSP (`SEC-6`) and close `SEC-7` / `SEC-8`.

**Overall Risk Verdict (`security`):** **Do not ship** to multi-user cloud production until `SEC-1`, `SEC-2`, and `SEC-3` are patched.

---

## 2. `cybersecurity` (Infrastructure, Supply Chain, Secrets, Android Hygiene, Threat Model)

### Verified Findings

#### [CYB-1] High — Android `android:allowBackup="true"` Exposes Local Auth Tokens & Health DB
- **Reference:** OWASP Mobile M9:2024 Insecure Data Storage / CWE-530
- **Location:** `android/app/src/main/AndroidManifest.xml:4-5`
- **Excerpt:**
  ```xml
  <application
      android:allowBackup="true"
  ```
- **Impact:** Allows ADB backup extraction or unencrypted cloud backup of Capacitor WebView `localStorage` (Supabase JWT refresh tokens from `src/lib/supabaseClient.ts:76-82`) and IndexedDB (`BARFiqOfflineDB` dog health/vet records and user PII).
- **Remediation:** Set `android:allowBackup="false"` and `android:fullBackupContent="false"` (and add `android:dataExtractionRules` for Android 12+ / API 31+) in `AndroidManifest.xml`.

#### [CYB-2] Medium — Debug APKs Tracked in Git History & Named Like Release Artifacts
- **Reference:** CWE-489 (Active Debug Code), CWE-540 (Inclusion of Sensitive Information in Source Code)
- **Location:** Git-tracked `BARFiq-v2.0.0.apk`, `BARFiq-v2.1.0.apk` (confirmed via `git ls-files`); `.gitignore:25` (`*.apk`); `android/app/build.gradle:50-65`
- **Impact:** `copyDebugApkToRoot` copies debug-signed (`android:debuggable="true"`) APKs into the repo root without a `-debug` suffix. Two APKs are tracked in Git despite `*.apk` in `.gitignore`, potentially embedding build-time `.env.local` `VITE_*` config into Git history.
- **Remediation:** Run `git rm --cached BARFiq-v*.apk`, rename the Gradle copy target to `BARFiq-v${android.defaultConfig.versionName}-debug.apk`, and distribute signed release APKs outside Git.

#### [CYB-3] Medium — Android Release Build Missing Minification, Explicit Network Security Config & Scoped `FileProvider`
- **Reference:** OWASP Mobile M5:2024, M7:2024 / CWE-295, CWE-732
- **Location:** `android/app/build.gradle:19-24`, `android/app/src/main/AndroidManifest.xml:4-10`, `android/app/src/main/res/xml/file_paths.xml:3`
- **Impact:**
  1. `minifyEnabled false` ships unobfuscated release bytecode with no `signingConfig`.
  2. `AndroidManifest.xml` omits `android:networkSecurityConfig` enforcing OS-level `cleartextTrafficPermitted="false"`.
  3. `file_paths.xml:3` exposes the entire external storage root (`<external-path name="my_images" path="." />`).
- **Remediation:** Enable `minifyEnabled true` and `shrinkResources true` for `release` with ProGuard keep rules; add `res/xml/network_security_config.xml` with `<base-config cleartextTrafficPermitted="false" />`; scope `file_paths.xml` to a dedicated app/cache subdirectory.

#### [CYB-4] Medium — Unhardened Supabase Auth Signup Defaults
- **Reference:** OWASP A07:2021 / CWE-287, CWE-521
- **Location:** `supabase/config.toml:20-23`
- **Impact:** Missing `[auth.email] enable_confirmations = true`, `password_requirements`, and signup rate limits lets unverified throwaway accounts immediately obtain `authenticated` JWTs and write to community catalog tables (`catalog_items`, `community_verifications`, `composition_reports`).
- **Remediation:** Enable email confirmations, set `password_requirements = "lower_upper_letters_digits"`, and configure auth rate limits in `supabase/config.toml`.

#### [CYB-5] Low — Missing CI/CD Security Gates & Unverified Live `npm audit`
- **Reference:** CIS Supply Chain / SOC 2 CC8.1
- **Location:** Repository root (no `.github/workflows/`)
- **Impact:** No automated PR gate runs dependency auditing, SAST/linting, secret scanning, or tests. *(Note: `npm audit` could not query `registry.npmjs.org` from this sandboxed/proxied environment, so live CVE lookup was not possible; `package-lock.json` is committed and dependencies are modern: `react 19.1.1`, `vite 7.1.7`, `@supabase/supabase-js 2.57.4`, `@capacitor/android 7.4.3`, `jspdf 3.0.3`, `zod 4.1.11`.)*
- **Remediation:** Add a GitHub Actions workflow running `npm ci`, `npm audit --audit-level=high`, `npm run lint`, `npm test`, and Gitleaks secret scanning on every PR.

### Secrets & Transport Hygiene Verified Clean
- `.env.local` is properly gitignored (`.gitignore:8`, absent from `git ls-files`).
- Zero hardcoded secrets, `service_role` keys, or `sb_secret` keys found in `src/` or `scripts/`.
- `capacitor.config.ts:10-13` enforces `allowMixedContent: false` and `androidScheme: 'https'`.

### STRIDE Threat Model Summary
- **Primary Assets:** Supabase user JWTs/refresh tokens, household/dog medical & feeding records, shared community BARF catalog integrity.
- **Top 3 Attack Paths:**
  1. Unverified signup (`CYB-4`) -> self-verify poisoned commercial product (`SEC-1`) or inject composition (`SEC-3`) -> allergic dogs fed unsafe food.
  2. Invited household `ADMIN` -> PostgREST self-promotion to `OWNER` + `OWNER` deletion (`SEC-2`).
  3. Local device backup (`CYB-1`) or future XSS without CSP (`SEC-6`) -> exfiltration of WebView `localStorage` JWTs and IndexedDB health DB.
- **Weakest Trust Boundary:** PostgREST RLS policies on community catalog and household membership tables.

### Prioritized Hardening Roadmap
- **Quick Wins:** `CYB-1` (`allowBackup="false"`), `CYB-2` (untrack APKs), `CYB-4` (Supabase auth confirmations/rate limits), `SEC-6` (CSP).
- **Structural Fixes:** New Supabase RLS migration (`SEC-1..3`, `SEC-7..8`), `CYB-3` (Android release minification/signing/network security config), `CYB-5` (CI/CD security pipeline).

**Posture Verdict (`cybersecurity`):** **Ship with fixes** (block public Android/cloud release until `CYB-1` and `SEC-1..3` are patched).

---

## 3. `ai-llm-safety` (AI / LLM Code Safety)

### Applicability & Deterministic Verification
- **Status:** **N/A for active runtime.** Zero AI/LLM packages (`openai`, `@anthropic-ai/sdk`, `@google/genai`, `ai`, `langchain`, etc.) exist in `package.json` or `scripts/`, and zero external LLM API calls exist in `src/`.
- `parseNaturalFeedingPhrase()` (`src/lib/i18nLanguageParser.ts:80-152`) is 100% deterministic local regex + string normalization.
- `runBoundedLanguageTask()` (`src/lib/i18nLanguageParser.ts:49-68`) is a dormant adapter wrapper referenced only in unit tests (`tests/domain/determinismAndGenAiBounds.test.ts:19-269`).
- **Positive Control:** `assertLlmPurposeAllowed()` (`src/lib/i18nLanguageParser.ts:5-37`) enforces an explicit allowlist (`['UI_TRANSLATION', 'LANGUAGE_PARSING']`) that hard-fails with `GENAI_BOUNDARY_VIOLATION` for any nutrition math, safety check, or meal-planning purpose.

### Pre-Integration Finding (Applicable Only If a Live LLM Adapter Is Connected)

#### [AI-1] Low (Dormant) — Bypassable Regex Output Sanitizer & Missing Length/Timeout Guardrails in `runBoundedLanguageTask`
- **OWASP LLM / CWE:** OWASP LLM05:2025 Improper Output Handling, OWASP LLM10:2025 Unbounded Consumption / CWE-400, CWE-116
- **Location:** `src/lib/i18nLanguageParser.ts:40-68`
- **Excerpt:**
  ```ts
  function sanitizeUntrustedText(rawOutput: string): string {
    return rawOutput
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<[^>]+>/g, '')
      .replace(/[\u2014\u2013]/g, '-')
      .trim();
  }
  export async function runBoundedLanguageTask(
    request: BoundedLanguageTaskRequest,
    adapter: BoundedLanguageAdapter,
  ): Promise<string> {
    assertLlmPurposeAllowed(request.purpose);
    const trimmed = request.inputText.trim();
    if (!trimmed) return '';
    const rawResult = await adapter({
      purpose: request.purpose,
      inputText: trimmed,
      targetLocale: request.targetLocale,
    });
    return sanitizeUntrustedText(rawResult);
  }
  ```
- **Concrete Exploit Scenario (if wired to a live LLM):**
  1. **Denial of Wallet / Token DoS:** No max length on `request.inputText`, no output length cap, and no timeout allow megabyte-sized prompts or hung requests.
  2. **Sanitizer Bypass:** Single-pass regex stripping is bypassable via nested tags (e.g., `<scr<script>ipt>`) and does not strip `javascript:` URIs if output were ever rendered outside plain React text nodes.
- **Concrete Fix:** Enforce `MAX_INPUT_CHARS = 1000`, `MAX_OUTPUT_CHARS = 2000`, and `AbortSignal.timeout(10_000)` before calling `adapter(...)`; keep output rendered strictly as plain text (or sanitize with DOMPurify if HTML is ever needed); and proxy any future LLM call through a rate-limited Supabase Edge Function so API keys never ship in the Android/PWA bundle.

### Prioritized Remediation Checklist (`ai-llm-safety`)
1. Add input/output length caps and request timeout to `runBoundedLanguageTask` prior to connecting any live LLM provider.

**Risk Verdict (`ai-llm-safety`):** **Ship** (no live LLM integration exists today; harden `AI-1` before wiring any model adapter).

---

## 4. `code-quality` (Correctness, Architecture, Maintainability)

### Verified Findings

#### [CQ-1] `[Bug]` Critical — `feedingSnapshots` Never Enqueued for Cloud Sync Yet Stamped `SYNCED` (Permanent Data Loss on 90-Day Prune) + Missing `enqueueSync` Calls
- **Location:** `src/db/repositories.ts:1148-1151`, `src/db/syncEngine.ts:231-236`
- **Excerpt:**
  ```ts
  // src/db/repositories.ts:1148-1151
  await this.db.feedingEvents.add(event);
  await this.db.feedingSnapshots.add(snapshot);
  await this.enqueueSync('feeding_events', event.id, 'UPSERT', event, `fe:${clientOpId}`);
  // feeding_snapshots is NEVER enqueued!

  // src/db/syncEngine.ts:231-236
  if (item.entityTable === 'feeding_events') {
    const snap = await db.feedingSnapshots.where('feedingEventId').equals(item.entityId).first();
    if (snap && snap.syncStatus !== 'SYNCED') {
      await db.feedingSnapshots.update(snap.id, { syncStatus: 'SYNCED' });
    }
  }
  ```
- **Why It Matters:** `feedingSnapshots` never uploads to Supabase, yet `markLocalEntitySynced` marks it `SYNCED`. After 90 days, `pruneHistoricalLocalCache` (`src/db/syncEngine.ts:288-297`) deletes `SYNCED` snapshots from IndexedDB — permanently destroying immutable nutrition snapshots that never reached the cloud.
  Additional repository writes missing `enqueueSync` (causing cloud drift or FK errors):
  - `addManualPlannedMeal` (`src/db/repositories.ts:1621-1666`): creates `mealPlans` and `plannedMeals` rows but only enqueues `RESERVE_STOCK`, failing Postgres FK checks when the new `meal_plan` is absent in the cloud.
  - `createDog` (`515-524`) & `updateDog` (`581-590`): omit `dog_profile_versions` and initial `weight_records`.
  - `addWeightRecord` (`1810-1823`): omits `weight_records`.
  - `generateAndSaveWeeklyPlan` (`1326-1328`), `optimizeExistingPlan` (`1522-1534`), `reevaluateDogFuturePlans` (`610-625`): omit `planned_meals` (and `meal_plans` in `reevaluateDogFuturePlans`).
  - `createRecipe` (`893-898`), `updateRecipeLines` (`932-939`), `addStockLot` (`700-721`): omit `recipe_versions`, `recipes` update, and `stock_transactions`.
  - `acceptInvitation` (`386-416`), `updateMemberRole` (`418-428`), `generateAndSaveShoppingList` (`1711-1716`), `generateAndSaveRetrospectiveShoppingList` (`1775-1780`), `updateShoppingItem` (`1785-1793`), `submitCommunityProduct` (`1906-1914` omits `product_composition_versions`), `confirmCommunityProduct` (`1978-2035`), `reportCommunityProduct` (`2037-2060`), `mergeDuplicateCommunityProduct` (`2062-2078`).
- **Concrete Improvement:** Enqueue `feeding_snapshots` explicitly right after `feeding_events` in `logFeedingEvent`, remove the `syncEngine.ts:231-236` shortcut, add `planned_meals` and `product_composition_versions` to `tableMap` (`src/db/syncEngine.ts:207-230`), and enqueue all missing mutations above (especially parent `meal_plans` before `RESERVE_STOCK`).

#### [CQ-2] `[Bug]` High — Multi-Day Planner Allocates Stock Lots *After* Their Expiration Date with Maximum FEFO Priority
- **Location:** `src/domain/mealPlanner.ts:95, 121-155`
- **Excerpt:**
  ```ts
  // buildEligibleStockPool (line 95): only checks lot.expiresAt >= startDate
  if (lot.expiresAt.slice(0, 10) < startDate.slice(0, 10)) {
    return false;
  }
  // pickStockItemsForCategory (lines 152-155):
  const daysUntilExpiry = Number.isFinite(expMs)
    ? Math.max(0, Math.round((expMs - refMs) / (24 * 60 * 60 * 1000)))
    : 30;
  ```
- **Why It Matters:** A lot expiring on Day 2 of a 7-day plan passes `buildEligibleStockPool`. On Day 5 (`referenceDateIso = plannedDate`), `pickStockItemsForCategory` never checks `lot.expiresAt < referenceDateIso`; instead `Math.max(0, expMs - refMs)` clamps `daysUntilExpiry` to `0`, giving expired raw meat the highest FEFO urgency bonus (`+15`).
- **Concrete Improvement:** Reject lots in `pickStockItemsForCategory` when `referenceDateIso && lot.expiresAt.slice(0, 10) < referenceDateIso.slice(0, 10)`.

#### [CQ-3] `[Bug]` High — Shopping List Generators Count Expired Stock Lots as Available Inventory
- **Location:** `src/domain/mealPlanner.ts:928-935`, `src/domain/retrospectiveShopping.ts:319-332`
- **Why It Matters:** Expired lots with `remainingGrams > 0` are counted as `inStockGrams`, under-ordering groceries and falsely marking items `isPurchased: true`. `generateShoppingListFromPlan` also ignores active `StockReservation` locks.
- **Concrete Improvement:** Filter out `lot.expiresAt.slice(0, 10) < todayIso` (via an explicit `referenceDateIso` parameter) in both functions, and subtract active reservations in `generateShoppingListFromPlan`.

#### [CQ-4] `[Bug]` High — Unhandled `ensureReferenceDataSeeded` Rejection Can Brick App on Loading Screen
- **Location:** `src/db/repositories.ts:153-160`, `src/db/barfiqDb.ts:146-152`, `src/context/AppContext.tsx:128-139`
- **Why It Matters:** `productCompositionVersions` and `recipeVersions` have Dexie `updating` immutability hooks (`IMMUTABLE_ENTITY`) that throw if any non-`syncStatus` field changes. Calling `bulkPut` on startup will reject unhandled if any future release updates a seed record with the same ID (or if IndexedDB fails), leaving `isReady === false` forever on `"Načítám BARFiq..."`.
- **Concrete Improvement:** Insert only missing IDs on immutable version tables (skip existing keys) and wrap the `AppContext` startup IIFE in `try/catch/finally` with an error state UI.

#### [CQ-5] `[Bug]` Medium — `fetchOlderHistoryOnline` Silently Swallows Supabase Errors
- **Location:** `src/db/syncEngine.ts:342-360`
- **Why It Matters:** Neither `feedRes.error` nor `healthRes.error` is checked; expired JWTs or network errors silently return empty arrays with `fromCloud: true`.
- **Concrete Improvement:** Check `if (feedRes.error || healthRes.error)` and return `{ feedingEvents: [], healthEvents: [], fromCloud: false, error: ... }` or throw.

#### [CQ-6] `[Bug]` Medium — `runSimplexPhase` Reports `'OPTIMAL'` When Iteration Limit Is Exhausted
- **Location:** `src/domain/ilpSolver.ts:68-128`
- **Why It Matters:** Exhausting `MAX_SIMPLEX_ITERS` (2500) falls through to `return { status: 'OPTIMAL', iterations }`, treating an unconverged or infeasible Phase-1 tableau as optimal.
- **Concrete Improvement:** Return `'ITERATION_LIMIT'` (or `'INFEASIBLE'`) after the `while` loop when `enterCol !== -1`.

#### [CQ-7] `[Bug]` Medium — Partial Bulk-Bag Feeding Prematurely Zeroes `remainingPortions`
- **Location:** `src/db/repositories.ts:1177-1180`
- **Why It Matters:** Feeding 200 g from a 1000 g / 1-portion bag computes `Math.max(1, Math.round(200/1000)) = 1`, setting `remainingPortions = 0` while `800 g` remain in stock.
- **Concrete Improvement:** Compute `nextRemainingPortions = nextRemainingGrams <= 0 ? 0 : Math.max(1, Math.round(nextRemainingGrams / Math.max(1, gramsPerPortion)))`.

#### [CQ-8] `[Bug]` Medium — Small-Dog Daily Liver/Organ Targets Amplified by `mealsPerDay`
- **Location:** `src/domain/mealPlanner.ts:442-449, 543-558`
- **Why It Matters:** `Math.max(2, Math.round(liver / mealsPerDay)) * mealsPerDay` doubles small-dog daily liver rations (e.g., 3 g across 3 meals -> clamped 2 g × 3 = 6 g, risking Vitamin A excess).
- **Concrete Improvement:** Use `Math.max(2, targets.barfBreakdownGrams.liver)` directly on `slot === 1` (and `secretingOrgan` on `slot === mealsPerDay`) without dividing, clamping, and multiplying back.

#### [CQ-9] `[Bug]` Medium — `PlannerView` Rotation Banner Misses Recipes, Commercial Mixes & Depleted Lots
- **Location:** `src/features/planner/PlannerView.tsx:68-77`
- **Why It Matters:** Passes empty `compositionVersionsById: {}` and `recipeVersionsById: {}` and omits depleted stock lots, causing `collectUnderlyingIngredientIds` to return empty and under-report active protein cooldowns compared to `generateAndSaveWeeklyPlan`.
- **Concrete Improvement:** Reuse `repo.buildEligibilityContext(activeHouseholdId)` via `useLiveQuery`.

#### [CQ-10] `[Bug]` Medium — PDF Margin Overflow & UI Edge-Case Bugs
- **Locations:**
  - `src/domain/vetReportPdf.ts:87-91`: `ensureSpace(6)` runs *before* `doc.splitTextToSize(...)`, allowing wrapped multi-line notes to clip off the A4 page bottom. Fix: compute `wrapped` first, then `ensureSpace(wrapped.length * 4.8)`.
  - `src/features/diary/DiaryView.tsx:222, 299`: clearing optional `datetime-local` causes `new Date('').toISOString()` `RangeError`. Fix: validate `!Number.isNaN(Date.parse(fedAt))` or mark `required`.
  - `src/features/dogs/DogsAndHealthView.tsx:311-319`: synchronous `URL.revokeObjectURL(url)` right after `link.click()` can abort downloads on Android WebView. Fix: defer via `setTimeout(() => URL.revokeObjectURL(url), 1000)`.
  - `src/features/dogs/DogsAndHealthView.tsx:148-162`: `useEffect(..., [activeDog])` discards unsaved diet/slot edits whenever any field on `activeDog` updates. Fix: key effect on `activeDog?.id`.

#### [CQ-11] `[Design]` Low — Dead Runtime Zod Schemas (`src/validation/schemas.ts`)
- **Location:** `src/validation/schemas.ts:6-88`
- **Why It Matters:** Five exported Zod schemas have zero imports across `src/`; only `ALLOWED_IMAGE_MIME_TYPES` and `MAX_RAW_IMAGE_BYTES` are imported (`src/lib/imageCompression.ts:4`), pulling `zod` into the bundle unused.
- **Concrete Improvement:** Wire schemas into form/repository boundaries or extract the two image constants into a lightweight module.

#### [CQ-12] `[Design]` Low — Monolith Files & Duplicated Planner Loops
- **Locations:** `src/db/repositories.ts` (2,082 lines), `src/features/dogs/DogsAndHealthView.tsx` (1,400 lines), `src/features/catalog/CatalogAndHouseholdView.tsx` (926 lines), `src/domain/mealPlanner.ts:173-180, 232-635` (dead `if (mealsPerDay <= 0) return null; return null;` branch and duplicated custom/default slot loops; `DAIRY_FERMENTED` at lines 404/599 and `ing-kelp-powder` at line 612 allocated without updating `totalTargetGrams`).
- **Concrete Improvement:** Split `repositories.ts` and the two mega-views by domain; unify shared slot-allocation helpers in `mealPlanner.ts`.

### Overall Assessment (`code-quality`)
- **Strengths:** Clean TypeScript domain types, strong deterministic nutrition/eligibility/ILP core, consistent offline-first architecture.
- **Top Risks:** Silent permanent snapshot data loss (`CQ-1`), expired raw meat scheduled by planner/shopping (`CQ-2`, `CQ-3`), and unhandled startup seeding failure (`CQ-4`).
- **Must-Fix List:** `CQ-1`, `CQ-2`, `CQ-3`, `CQ-4`.
- **Merge Recommendation:** **Request changes**.

---

## 5. `performance` (Latency, Bundle, Concurrency, Rendering, Data Access)

### Verified Findings

#### [PERF-1] High — 1.47 MB Monolithic JS Entry Bundle (Zero Code Splitting; Eager `jsPDF` + 150 KB Seed Data)
- **Location:** `vite.config.ts:8-45`, `src/App.tsx:2-9`, `src/features/dogs/DogsAndHealthView.tsx:16`, `src/db/repositories.ts:2-10`
- **Why It's Slow:** `dist/` emits a 1,468 KB main JS bundle plus `html2canvas` (201 KB), `canvg` (159 KB), `dompurify` (31.6 KB) pulled via static `jsPDF` import, and ~150 KB of static seed catalogs parsed on every Android WebView cold start even when IndexedDB is already populated.
- **Optimization:** `React.lazy` + `<Suspense>` on the 5 tabs in `App.tsx`; dynamic `import('../../domain/vetReportPdf')` inside `handleDownloadVetPdf`; dynamic `import('../data/catalogSeed')` & `breeds` inside `ensureReferenceDataSeeded()` only when `SEED_VERSION` mismatches; add `manualChunks` in `vite.config.ts`. *Trade-off:* brief async chunk load on first tab/PDF click.
- **Validation Metric:** Initial JS bundle size in `vite build` (`1.47 MB` -> `<500 KB`) and cold-start TTI on mid-tier Android WebView.

#### [PERF-2] High — `flushSyncQueue` Lacks Concurrency Mutex & Offline Early-Exit
- **Location:** `src/db/syncEngine.ts:241-263`
- **Why It's Slow:** Simultaneous `online` event (`AppContext.tsx:117`) and manual Sync click run two parallel loops over the same `queued` array, duplicating network requests and racing on `syncQueue.delete`/`update`. When unconfigured (`SUPABASE_NOT_CONFIGURED`) or offline, it executes N sequential IDB `update` transactions across all N queued items.
- **Optimization:** Coalesce concurrent calls per `db` instance via a module-level `WeakMap<BarfiqDatabase, Promise<FlushSyncResult>>`, and `break` immediately on `SUPABASE_NOT_CONFIGURED` or network errors.
- **Validation Metric:** Measure IDB writes and HTTP calls when clicking Sync rapidly offline with 100 queued items (target: 0 IDB writes, 1 coalesced run).

#### [PERF-3] High — Supabase Auth `useEffect` Tears Down & Re-Runs `getSession()` + `upsertExternalUser` on Login
- **Location:** `src/context/AppContext.tsx:150-161, 266-312`
- **Why It's Slow:** `signInExternal` updates `activeUserId` -> recreates `refreshHouseholds` -> recreates `signInExternal` -> unsubscribes `onAuthStateChange` and re-runs `getSession()`, `upsertExternalUser`, and `syncQueue` write a second time.
- **Optimization:** Pass `userId` as a parameter to `refreshHouseholds(userId)` (removing `activeUserId` from its dependency array) so the auth listener mounts once.
- **Validation Metric:** Count `getSession()` and `upsertExternalUser` invocations per login (2 -> 1).

#### [PERF-4] Medium — ~600 KB+ Unused Cyrillic, Greek & Vietnamese Font Subsets Bundled & Precached
- **Location:** `src/main.tsx:2-7`, `vite.config.ts:17`
- **Why It's Slow:** Bare `@fontsource/inter/400.css` imports emit 50+ non-Latin `.woff`/`.woff2` files into `dist/` and Workbox precache even though BARFiq only supports `cs` and `en`.
- **Optimization:** Import only `latin-*.css` and `latin-ext-*.css` subsets.
- **Validation Metric:** Total Workbox precached font bytes and precache entry count.

#### [PERF-5] Medium — 6 Sequential Full-Table `bulkPut` Transactions on Every Cold Start
- **Location:** `src/db/repositories.ts:153-160`
- **Why It's Slow:** Rewrites hundreds of unchanged seed rows across 6 sequential IndexedDB transactions before `setIsReady(true)` unblocks first paint.
- **Optimization:** Gate seeding behind a `SEED_VERSION` flag + non-empty check, and batch inside a single `db.transaction('rw', ...)` with `Promise.all`.
- **Validation Metric:** `ensureReferenceDataSeeded()` duration on repeat launch (<5 ms).

#### [PERF-6] Medium — Unmemoized `AppContext.Provider` Value Cascades App-Wide Re-Renders
- **Location:** `src/context/AppContext.tsx:179, 365-397`
- **Optimization:** Memoize `value` with `useMemo` and hoist stable `EMPTY_DOGS` / `EMPTY_RESTRICTIONS` constants.

#### [PERF-7] Medium — Unmemoized Recursive `evaluateCommunityRecipeSafety` Inside JSX Render
- **Location:** `src/features/catalog/CatalogAndHouseholdView.tsx:583-594`
- **Optimization:** Move `communityRecipes.map(...)` into `useMemo(..., [communityRecipes, restrictions, ctx])`.

#### [PERF-8] Medium — Inline Option Mapping Defeats `SearchableSelect` Memoization on Every Keystroke
- **Location:** `src/features/dogs/DogsAndHealthView.tsx:419-424`, `src/features/diary/DiaryView.tsx:249-253`
- **Optimization:** Memoize `breedOptions` (`[locale]`) and `searchableOptions` with `useMemo`.

#### [PERF-9] Medium — $O(L \times R)$ Reservation Scans Across Stock Lots
- **Location:** `src/domain/ilpSolver.ts:53-59`, `src/features/stock/StockAndRecipesView.tsx:274-283`, `src/features/planner/PlannerView.tsx:58-63`, `src/db/repositories.ts:741-745, 1335-1338, 1485-1488`, `src/domain/retrospectiveShopping.ts:327`
- **Optimization:** Pre-aggregate `Map<stockLotId, number>` once in $O(R)$ for $O(1)$ per-lot lookup; use `freshCtx.stockLotsById` instead of `stockLots.find(...)` in `repositories.ts:1335, 1485`.

#### [PERF-10] Low — Sequential N+1 IndexedDB Loops in `getUserHouseholds` & `markLocalEntitySynced`
- **Location:** `src/db/repositories.ts:276-286`, `src/db/syncEngine.ts:190-198`
- **Optimization:** Use `this.db.households.bulkGet(...)` and Dexie `.modify({ syncStatus: 'SYNCED' })`.

### Top 3 Highest-ROI Changes & Load-Testing Plan
1. `PERF-1`: Code-split tabs, `jsPDF`, and static seed data.
2. `PERF-2`: Add `flushSyncQueue` concurrency mutex and offline early-exit.
3. `PERF-5`: Gate reference seeding behind `SEED_VERSION`.
- **Load-Test Before Shipping:** `PERF-2` (200+ queued offline items reconnecting under flaky network) and `PERF-1` (cold start on mid-range Android WebView).

---

## 6. `testing` (Test Quality, Coverage Gaps, Determinism)

### Verified Findings

#### [TEST-1] High — RLS Policies Are Regex-Checked in `pg_policies`, Never Runtime-Executed Under `authenticated` Role
- **Location:** `tests/db/postgresSchema.test.ts:242-254`, `tests/db/syncToPostgresContract.test.ts:21-60`
- **Excerpt:**
  ```ts
  expect(match?.with_check ?? '').toMatch(/has_accepted_legal_consent/i);
  ```
- **Why It's Weak:** PGlite runs as superuser (bypassing RLS completely), so `SEC-1`, `SEC-2`, `SEC-3`, and `SEC-8` all pass green.
- **Concrete Fix:** Add PGlite integration tests running `SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub', $1, true);` asserting: (a) unconsented writes fail, (b) cross-household reads/writes fail, (c) `ADMIN` cannot promote self to `OWNER`, and (d) product creators cannot self-verify `catalog_items`.

#### [TEST-2] High — Zero Component Tests for `SearchableSelect`, `CompressedPhotoInput`, `SafetyBadge` & Untested Zod Schemas
- **Location:** `src/components/ui/SearchableSelect.tsx`, `src/components/ui/CompressedPhotoInput.tsx`, `src/components/ui/SafetyBadge.tsx`, `src/validation/schemas.ts`
- **Why It's a Gap:** No test caught `UX-1` (`SearchableSelect` filter-desync) or unused Zod schemas (`CQ-11`).
- **Concrete Fix:** Add Vitest + Testing Library unit tests for each UI component (filtering, empty-match state, selection sync, compression error alerts, all 4 safety statuses) and schema boundary tests.

#### [TEST-3] High — Untested `syncEngine` Failure/Retry Paths, `fetchOlderHistoryOnline` & `supabaseClient.ts`
- **Location:** `src/db/syncEngine.ts:241-360`, `src/lib/supabaseClient.ts` (only `failedCount === 0` happy path in `tests/db/offlineSyncAndRepos.test.ts:154-160, 650-653`)
- **Why It's a Gap:** `CQ-1` (`feedingSnapshots` not enqueued) and `CQ-5` (`fetchOlderHistoryOnline` swallowing errors) were never caught.
- **Concrete Fix:** Add unit tests simulating transport failures, checking `attempts` & `lastError`, testing `fetchOlderHistoryOnline` error responses, and testing `getSupabaseConfig` hostname validation.

#### [TEST-4] Medium — Time-Bomb Hardcoded `2027` Expiry Dates Mixed with Wall-Clock `Date.now()`
- **Location:** `tests/db/catalogLoadAndUsability.test.ts:81, 123`, `tests/db/offlineSyncAndRepos.test.ts:122, 126`, `tests/db/syncToPostgresContract.test.ts:147`
- **Why It's Flaky:** Tests combine live `new Date()` / `Date.now()` with hardcoded `2027-01` / `2027-02` expiry dates; once system time passes Jan 2027, FEFO and future-plan assertions will break.
- **Concrete Fix:** Use `vi.useFakeTimers()` + `vi.setSystemTime('2026-12-08T12:00:00Z')` or compute relative dates from one constant reference timestamp.

#### [TEST-5] Medium — Leaked Dexie DB Instances & Unrestored Module Spies Across Tests
- **Location:** `tests/db/offlineSyncAndRepos.test.ts:18-23`, `tests/db/syncToPostgresContract.test.ts:86`, `tests/ui/cloudAuthUuidMapping.test.tsx:11-23, 52, 97`, `tests/ui/p2AndP3Features.test.tsx:25`
- **Why It's a Gap:** Undeleted Dexie databases accumulate in `fake-indexeddb`, and `vi.spyOn(supabaseClientModule, ...)` is only `mockReset()` (never `mockRestore()`), risking cross-file spy leakage.
- **Concrete Fix:** Call `await db.delete()` and `vi.restoreAllMocks()` in `afterEach`.

#### [TEST-6] Medium — Monolithic 158-Line UI E2E Test & Missing Negative UI / ILP / Repo Edge Tests
- **Location:** `tests/ui/barfiqFlows.test.tsx:23-180` (30 s timeout, chains 6 unrelated flows, uses `fireEvent.change` at lines 150-154), `tests/domain/ilpSolver.test.ts` (3 happy paths only)
- **Why It's a Gap:** Early failure masks downstream regressions; ILP lacks infeasible/empty/sub-step/zero-target tests; `deleteDogRestriction`, `produceRecipeBatch`, `updateRecipeLines`, `copyCommunityRecipeToHousehold`, `reportCommunityProduct`, `addWeightRecord`, and negative UI flows (invalid email, `FORBIDDEN` override, `NEEDS_REVIEW` recovery) are untested.
- **Concrete Fix:** Split `barfiqFlows.test.tsx` into focused per-feature tests and add edge-case suites for `ilpSolver` and remaining repository mutations.

#### [TEST-7] Medium — Fragile Raw-Byte PDF Assertion & Incomplete PDF Coverage
- **Location:** `tests/lib/imageAndPdf.test.ts:166-189` (`new TextDecoder('latin1').decode(pdfResult.bytes)` and `periodBalance: null`, `functionalReport: null`, `cs` only)
- **Concrete Fix:** Test both `cs` and `en` locales with populated `periodBalance` and `functionalReport` payloads.

#### [TEST-8] Low — Tautological Smoke Test & Zero Automated Accessibility Tests
- **Location:** `tests/smoke.test.ts:5-7` (`expect(typeof indexedDB).toBe('object')`)
- **Concrete Fix:** Replace with a rendered app-shell check + `vitest-axe` automated a11y gate.

### Coverage-Gap Summary & Verdict (`testing`)
- **Riskiest Untested Paths:** Runtime `authenticated` RLS enforcement, `syncEngine` error/retry + `feedingSnapshots` sync, `SearchableSelect` filter/selection state, ILP infeasibility/expiry boundaries, and negative UI flows.
- **Suite Trustworthiness Verdict:** **Needs work** (strong deterministic domain tests, but blind to RLS bypasses, sync drops, and UI component regressions).

---

## 7. `accessibility` (WCAG 2.2 Level AA)

### Verified Findings

#### [A11Y-1] Blocker — Invisible Focus Indicator (`1.00:1`) on Top & Bottom Navigation Bars in Light Mode
- **WCAG Criterion:** 2.4.7 Focus Visible (AA), 1.4.11 Non-text Contrast >= 3:1 (AA)
- **Location:** `src/styles/tokens.css:16, 39, 93-101`, `src/components/layout/AppShell.tsx:46, 172`
- **Who It Hurts:** Keyboard-only and switch users cannot tell which nav tab, dog selector, sync, language, or theme button has focus because `--focus-ring: #0A5E4E` renders on `--bg-nav: #0A5E4E` (`1.00:1`).
- **Concrete Fix:** Scope `header, nav { --focus-ring: #D8C08A; }` in `tokens.css` (yields `4.34:1` non-text contrast against `#0A5E4E`, exceeding 3:1).

#### [A11Y-2] Blocker — Severe Text Contrast Failures in Dark Mode (`1.17:1–2.48:1`) & Light Mode Warnings (`3.85:1–4.29:1`)
- **WCAG Criterion:** 1.4.3 Contrast (Minimum >= 4.5:1) (AA)
- **Location:** `src/styles/tokens.css:42-53`, `src/features/catalog/CatalogAndHouseholdView.tsx:711`, `src/components/ui/CompressedPhotoInput.tsx:64, 69`, `src/features/auth/AuthAndConsentGate.tsx:333, 338`, `src/features/diary/DiaryView.tsx:365, 621`, `src/features/planner/PlannerView.tsx:266, 419, 492, 530, 536, 543, 636`, `src/features/stock/StockAndRecipesView.tsx:348, 591`, `src/features/dogs/DogsAndHealthView.tsx:1079, 1141, 1174, 1203`
- **Who It Hurts:** Low-vision and Dark Mode users cannot read status/warning/error copy where `--aura-phthalo` (`1.26:1–1.62:1` dark), `--safety-verify-bg` (`1.94:1–2.48:1` dark; `3.85:1–4.29:1` light), `--safety-forbidden-bg` (`1.50:1–1.93:1` dark), and Tailwind `dark:text-[#FCA5A5]` (unbound to `[data-theme='dark']` -> `#991B1B` at `1.17:1`) are used as foreground text.
- **Concrete Fix:** Add semantic text tokens (`--text-accent`, `--text-warning`, `--text-danger`) with verified >=4.5:1 contrast in both `:root` (`#0A5E4E`, `#92400E`, `#B91C1C`) and `[data-theme='dark']` (`#8AE3CF`, `#FCD34D`, `#FCA5A5`), and add `@custom-variant dark (&:where([data-theme=dark], [data-theme=dark] *));` to `src/styles/tokens.css`.

#### [A11Y-3] Major — Light-Mode Navigation Bar Text Below 4.5:1 (`4.24:1–4.34:1`)
- **WCAG Criterion:** 1.4.3 Contrast (Minimum >= 4.5:1) (AA)
- **Location:** `src/components/layout/AppShell.tsx:76, 139, 188`
- **Who It Hurts:** Low-vision users reading 11–14px nav labels (`#D8C08A` on `#0A5E4E` = `4.34:1`; `rgba(240,237,228,0.72)` on `#0A5E4E` = `4.24:1`).
- **Concrete Fix:** Lighten active nav gold to `#E6D3A3` (`5.35:1`) and raise inactive nav opacity to `0.85` (`5.21:1`).

#### [A11Y-4] Major — Multiple Form Inputs Lack Programmatic Labels
- **WCAG Criterion:** 1.3.1 Info and Relationships (A), 3.3.2 Labels or Instructions (A), 4.1.2 Name, Role, Value (A)
- **Location:** `src/features/dogs/DogsAndHealthView.tsx:738-747, 1027-1037, 1126-1132, 1322-1336`, `src/features/catalog/CatalogAndHouseholdView.tsx:837-843, 849-855, 872-885`
- **Who It Hurts:** Screen-reader users encounter unlabeled inputs (relying solely on `placeholder`, which disappears on input).
- **Concrete Fix:** Pair every input with `<label htmlFor>` (or `aria-label` for compact inline fields).

#### [A11Y-5] Major — Hardcoded Czech `aria-label`s & Initial `<html lang="cs">` Mismatch in English Mode
- **WCAG Criterion:** 3.1.1 Language of Page (A), 3.1.2 Language of Parts (AA), 4.1.2 (A)
- **Location:** `index.html:2`, `src/i18n/index.ts:8-27`, `src/components/layout/AppShell.tsx:66, 173`, `src/features/auth/AuthAndConsentGate.tsx:318`
- **Who It Hurts:** English screen-reader users hear Czech voice pronunciation on page load and Czech accessible names (`"Hlavní navigace"`, `"Zobrazit heslo"`).
- **Concrete Fix:** Set `document.documentElement.lang = savedLang` on startup in `src/i18n/index.ts` and localize all `aria-label` strings in `cs.json` / `en.json`.

#### [A11Y-6] Major — Live Region Misuse (`role="status"` on Static Badges; Missing on Dynamic Errors/Toasts)
- **WCAG Criterion:** 4.1.3 Status Messages (AA)
- **Location:** `src/components/ui/SafetyBadge.tsx:36`, `src/features/diary/DiaryView.tsx:364-368, 652-656`, `src/features/planner/PlannerView.tsx:491-495`, `src/features/stock/StockAndRecipesView.tsx:590-594`, `src/features/dogs/DogsAndHealthView.tsx:1078-1082, 1140-1144, 1202-1206`, `src/features/auth/AuthAndConsentGate.tsx:337-341`
- **Who It Hurts:** Screen-reader users receive noisy chatter from static list badges while real validation errors (`manualError`) and success banners go unannounced.
- **Concrete Fix:** Remove `role="status"` from `SafetyBadge`; add `role="status"` to feedback banners and `role="alert"` to `PlannerView` `manualError`.

#### [A11Y-7] Minor — Missing `<main>` Landmark on Auth/Loading Screens & No Skip Link
- **WCAG Criterion:** 1.3.1 (A), 2.4.1 Bypass Blocks (A)
- **Location:** `src/features/auth/AuthAndConsentGate.tsx:119, 202`, `src/App.tsx:17-20`, `src/components/layout/AppShell.tsx:44-169`
- **Concrete Fix:** Wrap Auth/Consent/Loading screens in `<main>` and add a `sr-only focus:not-sr-only` skip link targeting `<main id="main-content">`.

#### [A11Y-8] Minor — Toggle/Filter Button Groups Omit `aria-pressed`
- **WCAG Criterion:** 4.1.2 Name, Role, Value (A)
- **Location:** `src/features/diary/DiaryView.tsx:419-436`, `src/features/stock/StockAndRecipesView.tsx:313-322`, `src/features/dogs/DogsAndHealthView.tsx:758-776, 1048-1066`, `src/features/catalog/CatalogAndHouseholdView.tsx:769-782`
- **Concrete Fix:** Add `aria-pressed={isSelected}` to every toggle/filter button.

#### [A11Y-9] Minor — Sync Button Accessible Name & Missing Table `scope="col"`
- **WCAG Criterion:** 4.1.2 (A), 1.3.1 (A)
- **Location:** `src/components/layout/AppShell.tsx:109-130`, `src/features/diary/DiaryView.tsx:537-546`, `src/features/dogs/DogsAndHealthView.tsx:1224-1233`
- **Concrete Fix:** Give the Sync button a full `aria-label` (online/offline state + pending count + action) and add `scope="col"` to all `<th>` elements.

#### [A11Y-10] Minor — Undersized Touch Targets (~22 px Chips & 36 px Delete Icon)
- **WCAG Criterion:** 2.5.8 Target Size (Minimum >= 24x24px) (AA)
- **Location:** `src/features/dogs/DogsAndHealthView.tsx:760-776, 1050-1066, 1169-1178`
- **Concrete Fix:** Set `min-h-[36px]` (or `min-h-[44px]`) on category chips and `min-h-[44px] min-w-[44px]` on delete icon buttons.

### Remediation Priority, Verdict & Manual Tests (`accessibility`)
- **Priority Order:** `A11Y-1` -> `A11Y-2` -> `A11Y-4` -> `A11Y-5` -> `A11Y-6` -> `A11Y-3` -> `A11Y-7..10`.
- **AA Conformance Verdict:** **Fail** (fails 2.4.7, 1.4.3, 1.3.1, 3.1.1, 4.1.2, 4.1.3, 2.5.8).
- **3 Manual Tests to Run:**
  1. Full keyboard-only `Tab` walkthrough in Light & Dark modes confirming visible focus rings on every nav and form control.
  2. NVDA / Android TalkBack screen-reader pass in English mode across Auth, Diary, and Dogs views.
  3. 200% zoom and 320px narrow-viewport reflow test on `DogsAndHealthView` and `CatalogAndHouseholdView`.

---

## 8. `usability-ux` (Usability, User Flows, Nielsen Heuristics)

### Verified Findings

#### [UX-1] Blocker — `SearchableSelect` Visual-vs-State Desync Can Log the Wrong Food Item
- **Heuristic Violated:** Nielsen #5 (Error Prevention), #1 (Visibility of System Status)
- **Location:** `src/components/ui/SearchableSelect.tsx:36-85`, `src/features/diary/DiaryView.tsx:242-250`
- **User Impact:** A user searching `"losos"` while beef is selected sees salmon (or blank) in `<select>`, while React `selectedSourceKey` stays on beef; submitting silently logs beef (high risk for allergic dogs).
- **Before / After:**
  - *Before:* `filtered` narrows `<option>`s without updating `value`; empty match renders a blank `<select>`.
  - *After:* Auto-sync `onChange(filtered[0].id)` when `filtered.length > 0 && !filtered.some(o => o.id === value)` (or render an explicit selectable list) and display a localized "No matching items" empty state when `filtered.length === 0`.

#### [UX-2] Major — Password Reset Reports False Success Offline or With Empty Email
- **Heuristic Violated:** Nielsen #1 (Visibility of System Status), #9 (Help Users Recognize, Diagnose, and Recover from Errors)
- **Location:** `src/features/auth/AuthAndConsentGate.tsx:108-115`
- **User Impact:** Clicking "Reset password" with a blank email or without Supabase configured displays "Reset email sent" even though nothing occurred.
- **Before / After:**
  - *Before:* `if (!client || !email.trim()) { setMessage(t('auth.resetSent')); return; }`
  - *After:* Validate `email.trim()` (show inline error if empty) and explain that password reset requires a configured cloud account when `!client`.

#### [UX-3] Major — No Confirmation or Undo for Life-Safety & Destructive Actions
- **Heuristic Violated:** Nielsen #5 (Error Prevention), #3 (User Control and Freedom)
- **Location:** `src/features/dogs/DogsAndHealthView.tsx:1167-1178`, `src/features/catalog/CatalogAndHouseholdView.tsx:899-911`, `src/features/planner/PlannerView.tsx:332-340`
- **User Impact:** A single accidental tap deletes a dog's confirmed allergy ban (`deleteDogRestriction`), prunes local cache, releases all stock locks, or signs out with `pendingSyncCount > 0`.
- **Before / After:** Replace single-tap destructive actions with an inline two-step confirm (`Remove` -> `Confirm / Cancel`) and warn on sign-out if unsynced local changes exist.

#### [UX-4] Major — Recipe Builder Pre-Fills 4 Unremovable Beef/Lamb Ingredients
- **Heuristic Violated:** Nielsen #3 (User Control and Freedom)
- **Location:** `src/features/stock/StockAndRecipesView.tsx:32-37, 480-528`
- **User Impact:** `recipeLines` initializes with 4 hardcoded beef/lamb lines and renders no remove/edit controls—owners of beef-allergic dogs cannot create a beef-free recipe.
- **Before / After:** Add a per-line remove button and a "Clear template" button (or start with an empty list).

#### [UX-5] Major — Silent Error Swallowing & Missing Loading/Success Feedback on Core Mutations
- **Heuristic Violated:** Nielsen #1 (Visibility of System Status), #9 (Error Recovery)
- **Location:** `src/components/layout/AppShell.tsx:111`, `src/features/diary/DiaryView.tsx:177-212`, `src/features/planner/PlannerView.tsx:177-225`, `src/features/stock/StockAndRecipesView.tsx:148-237, 551-588`, `src/features/dogs/DogsAndHealthView.tsx:221-383`
- **User Impact:** Manual sync discards `{ syncedCount, failedCount }`; feeding log, planner generation, stock add, and dog/health forms lack `try/catch`, `busy` guards, or confirmation banners, causing silent failures and accidental double-submits.
- **Before / After:** Wrap all async mutations in `try/catch/finally` with `busy` disabled states, concise `role="status"` confirmation feedback, and actionable `role="alert"` error messages; disable `handleProduceBatch` when `householdRecipes` is empty.

#### [UX-6] Minor — Hardcoded Czech Strings & `Kč` Currency Leak Into English Mode
- **Heuristic Violated:** Nielsen #2 (Match Between System and Real World), #4 (Consistency and Standards)
- **Location:** `src/App.tsx:19`, `src/features/planner/PlannerView.tsx:669`, `src/features/auth/AuthAndConsentGate.tsx:37, 83, 93, 351`, `src/components/ui/CompressedPhotoInput.tsx:41`, `src/features/stock/StockAndRecipesView.tsx:212`, `src/features/dogs/DogsAndHealthView.tsx:37-42, 324`, `src/features/catalog/CatalogAndHouseholdView.tsx:52, 181, 226, 239, 348, 764, 809-810`, `src/context/AppContext.tsx:207, 239, 302`
- **Before / After:** Move every hardcoded Czech string and currency label into `cs.json` and `en.json`.

#### [UX-7] Minor — Custom Diet Macro Percentages Lack Live 100% Sum Validation
- **Heuristic Violated:** Nielsen #5 (Error Prevention)
- **Location:** `src/features/dogs/DogsAndHealthView.tsx:634-710, 919-993`
- **Before / After:** Show a live `Total: X%` badge and warn/block save when total != 100%.

#### [UX-8] Minor — High Cognitive Load on Mega-Views & Missing Empty States
- **Heuristic Violated:** Nielsen #8 (Aesthetic and Minimalist Design)
- **Location:** `src/features/dogs/DogsAndHealthView.tsx:1146, 1235, 1347` (1,400 lines), `src/features/catalog/CatalogAndHouseholdView.tsx` (926 lines)
- **Before / After:** Collapse "Add new dog" behind an expandable toggle when `activeDog` exists, add helpful empty-state prompts for empty lists, and group `CatalogAndHouseholdView` into 3 clear sub-tabs (Catalog / Recipes / Household & Account).

### Top 5 UX Improvements Ranked & Delight Opportunity
1. `UX-1`: Fix `SearchableSelect` visual-vs-state sync and empty-match state.
2. `UX-5`: Add `busy` states, `role="status"` confirmations, and `role="alert"` error banners to all core mutations + Sync.
3. `UX-3`: Add two-step confirmation for allergy deletion, cache pruning, lock release, and sign-out with pending syncs.
4. `UX-4`: Make recipe builder lines removable/editable.
5. `UX-2`: Validate email and cloud connection honestly in password reset.
- **Delight Opportunity:** Add a one-tap **"Duplicate yesterday's meal"** shortcut in `DiaryView` that pre-fills yesterday's exact items/grams while re-running live `checkEligibility` and FEFO stock lookup.

---

## Overall Verdict & Prioritized Remediation Roadmap

**Overall Verdict:** **Do not ship** to multi-user cloud / Android production until critical data-loss, RLS authorization, safety-picker, and accessibility blockers are resolved.

### Recommended Execution Order

1. **Wave 1 — Data Integrity & Pet Safety (Critical/Blocker):**
   - `CQ-1`: Enqueue `feeding_snapshots` and all missing parent/child mutations; remove premature `SYNCED` shortcut.
   - `UX-1`: Fix `SearchableSelect` visual-vs-state desync.
   - `CQ-2` & `CQ-3`: Exclude expired stock lots per meal date in `mealPlanner.ts` and in shopping generators.
   - `CQ-4`: Safe startup seeding on immutable tables + `AppContext` error fallback.
2. **Wave 2 — Cloud & Mobile Security (High/Medium):**
   - New Supabase migration patching `SEC-1`, `SEC-2`, `SEC-3`, `SEC-7`, `SEC-8`.
   - `CYB-1` (`android:allowBackup="false"`), `CYB-2` (untrack debug APKs), `SEC-6` (CSP), `SEC-4` (Supabase hostname allowlist), `SEC-5` (CSPRNG + email-bound invites), `CYB-4` (auth confirmations/rate limits).
3. **Wave 3 — WCAG 2.2 AA & Core UX (Blocker/Major):**
   - `A11Y-1` (nav focus ring), `A11Y-2` & `A11Y-3` (Dark/Light contrast tokens + Tailwind `@custom-variant dark`), `A11Y-4..6` (labels, `<html lang>`, live regions).
   - `UX-2..5` (honest reset, destructive confirmations, removable recipe lines, mutation feedback).
4. **Wave 4 — Performance, Test Hardening & Maintainability:**
   - `PERF-1..5` (code splitting, `flushSyncQueue` mutex + early-exit, auth effect fix, Latin-only fonts, seed version gate).
   - `TEST-1..6` (live `authenticated` RLS PGlite tests, UI component tests, `syncEngine` failure tests, fake timers, `afterEach` cleanup).
   - `CQ-5..12`, `A11Y-7..10`, `UX-6..8`, `CYB-3`, `CYB-5`.
