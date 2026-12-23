# BARFiq User Documentation

BARFiq is a 100% free, deterministic raw dog food (BARF) diary, safety checker, nutrient tracker, and household freezer planner for Web, PWA, and Android. The interface opens in Czech (`cs`) by default and lets you switch to English (`en`) at any time from the top navigation bar.

> **Warning:** BARFiq is an informational and record-keeping helper built on deterministic nutrition tables (FEDIAF and USDA). It does not replace veterinary examination, diagnosis, or clinical nutrition advice.

## Getting Started

### Signing In and Accepting the Mandatory Legal Consent

Before you can create a dog profile, build a meal plan, or log feedings, BARFiq requires two steps:

1. Sign in with your email and password, continue with Google (when connected to a Supabase project), or launch a local offline profile directly on your device.
2. Read the **Informovaný souhlas a vyloučení odpovědnosti** (Informed Consent and Liability Waiver) screen, check the acknowledgment box, and click **Potvrdit souhlas a vstoupit**.

> **Note:** Your consent version (`2026-10-v2.0`) and exact timestamp are stored locally and queued for cloud sync. You can view your consent receipt anytime under **Katalog a účet**.

### Switching Language and Light or Dark Theme

- Use the **CS / EN** button in the top header to switch immediately between Czech and English.
- Use the sun or moon button in the top header to switch between Light mode (warm Sand surfaces) and Dark mode (deep Onyx and Forest Depth surfaces).

## Managing Dogs, Allergies, and Health Logs

Open **Psi a zdraví** (Dogs & Health) from the 5-item navigation bar.

### Creating a Dog Profile and Calculating Dynamic Needs

1. Enter your dog's name, birth date, sex, and neutered status.
2. Search the built-in 37-breed catalog (grouped by `TOY`, `SMALL`, `MEDIUM`, `LARGE`, `GIANT`, plus crossbreeds).
3. Enter current weight, target weight, life stage (`PUPPY_GROWING`, `YOUNG_ADULT`, `ADULT`, `SENIOR`, `PREGNANT_LACTATING`), activity level (`LOW`, `NORMAL`, `HIGH`, `WORKING_SPORT`), Body Condition Score (`BCS 1-9`), and Muscle Condition Score (`MCS`).
4. Optionally attach a dog photo. BARFiq compresses images automatically on your device to at most 1200 px before saving.
5. Click **Přidat psa**.

BARFiq deterministically calculates daily energy (`MER kcal/day`), daily BARF portion (`g/day`), Ca:P ratio targets, and micronutrient ranges. Updating weight, activity, diet style, or meal routines creates a new immutable profile version without altering past feeding records.

### Selecting Diet Styles (BARF Classic, PREY 80/10/10, Monoprotein) and Meal Slot Routines

1. Under **Psi a zdraví**, select **Styl diety** when creating or updating a dog:
   - **Klasický BARF (70/12/10/8):** Standard raw muscle, bone, liver, secreting organ, and plant/functional proportions.
   - **PREY model (80/10/10, bez rostlin):** Strictly 80% muscle meat, 10% raw meaty bone, 5% liver, 5% secreting organ, and 0% plant matter.
   - **Monoprotein:** Restricts all planned animal ingredients to a single chosen protein family (for example Lamb or Rabbit) during elimination diets.
2. Under **Rozložení denních porcí**, choose between balanced standard meals or a custom slot routine such as **Ráno kosti / Večer maso a orgány** so the weekly planner distributes daily grams into labeled slots automatically.

### Configuring Allergies, Intolerances, and Safety Rules

1. Under **Alergie, intolerance a omezení**, choose a restriction type:
   - **Hard blocking rules:** `Potvrzená alergie`, `Podezření na alergii`, `Intolerance`, `Veterinární zákaz`.
   - **Soft rule:** `Preference (měkké)` (deprioritized in auto-plans, never treated as a medical ban).
2. Choose an allergen group (such as Poultry, Beef, Fish, Dairy, Egg, or Grains) and add optional notes.
3. Click **Přidat omezení**.

> **Warning:** Whenever you add or edit a dog's restrictions, BARFiq automatically scans future meal plans and marks any affected plan as **Vyžaduje revizi** (`NEEDS_REVIEW`). Historical feeding snapshots are never modified.

### Recording Weight, Stool Scores, Vet Visits, and Exporting PDF

1. Log new weigh-ins under the weight table to track weight progression alongside BCS.
2. Log stool quality (1-7 scale, ideal 2-3), symptoms with severity (1-5), medications with dosage and frequency (for example `16 mg`, `1x daily`), vaccinations with vaccine batch/lot and next booster due date, or vet visits, with optional compressed medical report photos.
3. Click **Stáhnout PDF pro veterináře** to generate and download a structured veterinary summary containing dog details, allergies, weight trend, dedicated sections for symptoms, medications with dosages, vaccinations, stool/vet events, granular Ca:P and EPA/DHA averages, and Layer 1 / Layer 2 nutrition summaries.

## Logging Meals and Inspecting Two-Layer Nutrition

Open **Deník** (Diary).

### Understanding Safety Badges

Every raw ingredient, commercial mix, recipe, or freezer batch displays an automatic recursive safety verdict for the active dog:

| Badge (CZ) | Badge (EN) | Meaning | Auto-Plan Behavior |
| :--- | :--- | :--- | :--- |
| `VHODNÉ` | `SUITABLE` | No conflict with any restriction | Allowed |
| `POUZE PREFERENCE` | `PREFERENCE_ONLY` | Soft dislike only | Deprioritized |
| `NELZE OVĚŘIT` | `CANNOT_VERIFY` | Incomplete label or generic animal derivatives | Strictly excluded |
| `ZAKÁZÁNO` | `FORBIDDEN` | Contains a confirmed/suspected allergen, intolerance, or vet ban | Strictly excluded |

### Recording a Feeding

1. Click **Zapsat krmení** (**Log feeding**) to open the collapsible entry panel (feeding history and rolling nutrition tables stay visible above/below while collapsed). Press **Zavřít formulář** or `Escape` at any time to close the panel.
2. Optionally pick a predefined portion from the **Předvyplnit z aktivního jídelníčku** (**Predefined portions from active meal plan**) picker, grouped by meal slot and date, to pre-fill the stock lot, planned grams, and slot context automatically.
3. Or search and select any freezer stock portion, USDA raw ingredient, commercial product, or recipe manually, and adjust grams, date/time, and notes.
4. If an item carries a `ZAKÁZÁNO` or `NELZE OVĚŘIT` badge, BARFiq blocks submission until you explicitly confirm the manual override checkbox.
5. Click **Uložit krmení** (**Save feeding**).

> **Tip:** Logging a planned freezer stock portion saves an immutable **Neměnný snapshot**, deducts stock idempotently, and automatically marks the matching `ACTIVE` reservation lock as `CONSUMED`.

### Reading Layer 1 Micronutrients, Granular Ca:P & EPA/DHA, and Layer 2 Bioactives

- **Granulární bilance (Ca:P a Omega-3 EPA / DHA):** Switch between rolling windows of `1`, `7`, `14`, `21`, `30`, or `60` days to inspect daily Calcium, Phosphorus, Ca:P ratio, exact marine `EPA`, `DHA`, combined `EPA + DHA`, and `EPA:DHA` ratio calculated directly from immutable feeding snapshots. Plant ALA (such as flaxseed) is never counted toward marine EPA/DHA.
- **Vrstva 1 (Přesné mikroživiny):** Shows daily averages across the selected rolling window for 35 nutrients including Ca, P, Ca:P ratio, Mg, K, Na, Fe, Zn, Cu, Mn, I, Se, Vitamins A/D/E/K/B1-B12/C, taurine, and Omega 3/6 (with EPA and DHA). When a food lacks a lab value, BARFiq displays **neznámé** (`unknown`) rather than a misleading zero.
- **Vrstva 2 (Funkční a bioaktivní látky):** Tracks serving frequency for 8 functional groups (antioxidants, probiotics, joint collagen, soluble/insoluble/prebiotic fiber, digestive enzymes, and marine omega sources), highlighting groups missing over the selected window.

## Weekly Meal Planning, Inventory Locks, and Retrospective Shopping

Open **Plánovač** (Planner).

1. Pick a start date and click **Automaticky sestavit 7 dní**. BARFiq runs strictly in inventory-only mode (**Pouze dostupné zásoby (ILP)**) using a deterministic Simplex/Branch-and-Bound solver with 1-5 day intelligent rotation penalties to force protein variety, respects your dog's diet style and meal slot routines, and creates real-time stock reservation locks so multi-dog or multi-plan schedules never double-book the same freezer pack. When household stock cannot cover a category or day, BARFiq displays an explicit shortfall notice instead of fabricating unstocked catalog items.
2. View active reservation locks directly in the planner header (or under **Zásoby** as Available vs. Reserved grams), and click **Uvolnit zámky** if you want to release a plan's locks early. Logging a stocked meal automatically consumes its reservation lock.
3. Review each day's card and its live macro/nutrition summary (grams, kcal, protein, fat, and Ca:P). Click **Upravit / vyměnit** on any planned meal line to swap the ingredient to another eligible, unexpired, in-stock pack from the exact same BARF category (muscle to muscle, bone to bone, liver to liver, secreting organ to secreting organ, or matching side category) and/or adjust grams within unreserved stock bounds.
4. Use the two-step **Smazat den** action on any day card to delete only that day's planned meals and release only its active reservations, or use **Smazat plán** in the planner header (two-step confirmation) to delete the entire plan and release all its active reservations while preserving any `CONSUMED` records and historical feeding snapshots.
5. Add custom meals manually from available household stock or click **Optimalizovat plán** to replace flagged items after an allergy change.
6. Click **Vytvořit nákupní seznam** to sum all safe ingredients needed for the plan and subtract unreserved safe stock.
7. Use **Retrospektivní audit a korekční nákup (30-60 dní)** to audit immutable feeding snapshots from the past 30, 45, or 60 days for `Ca:P`, Zinc, Copper, or `EPA/DHA` deficits and single-protein overexposure (`>60%`), generating an allergen-safe corrective shopping list rounded up to retail pack sizes (such as `500 g`, `250 g`, or `100 g`).
8. Check off purchased items and optionally type actual paid prices (pricing is strictly optional and never blocks planning).

## Managing Freezer Stock and Batching Recipes

Open **Zásoby** (Stock).

- Filter packs across **Mrazák** (Freezer), **Lednice** (Fridge), and **Spíž** (Pantry). Items are ordered automatically by soonest expiration date (FEFO) with banners for expiring packs and low household supply. You can stock both the 78 built-in raw BARF staples and all 69 commercial catalog products.
- Build versioned household recipes by adding raw ingredients and gram amounts, publish new immutable recipe versions (`v+1`) without altering past logs, and click **Vyrobit dávku do skladu** with your actual post-prep yield weight and portion count to create a tracked freezer lot.

## Community Catalog, Recipes, and Household Sharing

Open **Katalog a účet** (Catalog & Account).

### Adding and Verifying Community Commercial Products

1. Fill in brand, product type, name, primary ingredient or label text, and optional compressed label photo.
2. Check **Obsahuje obecné živočišné deriváty** if the label uses vague declarations so the safety engine marks it `NELZE OVĚŘIT`.
3. Submitted products go live immediately with the **Čeká na schválení** (`PENDING_REVIEW`) badge.
4. Products promote automatically to **Ověřený komunitní údaj** (`VERIFIED`) once 3 independent users confirm accuracy (self-confirmations are blocked) or a system administrator approves them.
5. **Community Commercial Products** starts collapsed behind the **Zobrazit komunitní produkty (N)** toggle button to keep the page focused. When expanded, any item carrying a `NELZE OVĚŘIT` (`CANNOT_VERIFY`) badge displays a concise 1-line explanation (for example, generic animal derivatives, unspecified meat/vegetable species, unmapped ingredients, or missing exact percentages) so you can immediately distinguish listing verification from full allergen verifiability.
6. Anyone can flag inaccuracies with **Nahlásit chybu**. Product authors and system administrators can publish immutable composition updates (**Nová verze složení (v+1)**) without altering past feeding logs, and system administrators can merge duplicates (**Sloučit duplikát**) into a canonical catalog item.

### Adjusting or Removing Stock Lots in Zásoby

- Open **Zásoby** to view active Freezer, Fridge, and Pantry lots sorted by soonest expiry (FEFO).
- Click **Odečíst gramy** (`Deduct grams`) on any lot to subtract grams used, spoiled, or discarded outside meal logging; the form validates the amount against remaining stock and previews the new balance.
- Click **Odebrat ze skladu** (`Remove from stock`) to remove an entire lot through a two-step confirmation panel.
- If the deduction or removal affects active meal-plan reservations, BARFiq displays an explicit warning listing the affected reserved grams and planned meals before you confirm. Confirming atomically releases affected active reservations and flags impacted future meal plans as **Vyžaduje revizi** (`NEEDS_REVIEW`), while keeping past feeding history and consumed records untouched.

### Browsing Community Recipes with Dynamic Safety Locks

- By default, **Skrýt nebezpečné recepty pro aktivního psa** is enabled so community recipes violating your active dog's strict allergies, intolerances, veterinary bans, or complete-label rules stay hidden, with a banner showing how many unsafe recipes were filtered out.
- If you uncheck the filter to inspect restricted recipes, every unsafe recipe remains locked behind a severe warning banner listing the exact violated constraints; the **Uložit do domácnosti** button stays disabled until you explicitly check the per-recipe health risk acknowledgment box.

### Sharing a Household and Account Maintenance

- **Roles:** `OWNER` (full household administration), `ADMIN` (can invite members and manage data), and `MEMBER` (can log meals, manage dogs, stock, and plans).
- Create an invite code for a family member or join an existing household with a code.
- BARFiq runs 100% offline-first using local browser storage, keeping active dogs, current stock, and the last 90 days of synced logs locally. Cloud sync is managed automatically via application environment configuration (no manual backend settings are exposed in the UI). Use the **Účet, souhlas a údržba** panel to review your consent receipt, prune local cache older than 90 days, or sign out.

## Troubleshooting

- **Button to enter app is disabled on the Legal Consent screen:** You must check the consent confirmation checkbox before **Potvrdit souhlas a vstoupit** activates.
- **Older feedings (> 90 days) are not visible offline:** BARFiq intentionally keeps only the last 3 months of synced history on-device to stay fast and light; click **Načíst starší historii (nad 3 měsíce online)** in the Diary when connected to Supabase.
- **A commercial mix never appears in automatic weekly plans:** Check its safety badge. Any product marked `NELZE OVĚŘIT` (incomplete composition or generic animal derivatives) or `ZAKÁZÁNO` is excluded by hard safety rules.
- **After upgrading the Android APK, the app reloads once on first launch:** BARFiq automatically clears legacy offline web caches inside the Android app on upgrade so the full food catalog and latest features appear immediately.

## Document History

| Version | Date (YYYY-MM-DD) | Author / Contributor | Description of Changes |
| :--- | :--- | :--- | :--- |
| 1.0.0 | 2026-12-02 | Vojtech Sildberger | Initial user documentation covering all BARFiq v2.0 workflows |
| 1.1.0 | 2026-12-07 | Vojtech Sildberger | Documented BARFiq v2.2 Delta workflows: ILP inventory reservation locks, 30-60d retrospective corrective shopping with pack rounding, 1-5d rotation, PREY 80/10/10 & Monoprotein routines, rolling Ca:P & EPA/DHA tracking, recipe/profile versioning, expanded health/medication/vaccination PDF export, and community recipe safety locks |
| 1.1.1 | 2026-12-22 | Vojtech Sildberger | Clarified commercial catalog availability in Stock/Planner and added Android APK upgrade cache-refresh note in Troubleshooting |
| 1.2.0 | 2026-12-22 | Vojtech Sildberger | Documented CUSTOM diet style & manual macro/kcal overrides, interactive custom meal slot builder, 21-day rolling nutrition window, and community product composition v+1 / duplicate merge controls |
| 1.3.0 | 2026-12-22 | Vojtech Sildberger | Documented Wave 1-4 audit UX & accessibility upgrades: auto-synced searchable food pickers, two-step confirmations for destructive/safety actions, removable recipe builder lines, honest password-reset validation, live Sync status notices, and WCAG 2.2 AA Light/Dark contrast & keyboard focus |
| 1.4.0 | 2026-12-22 | Vojtech Sildberger | Documented strict stock-only meal planning, two-step Delete Day and Delete Plan controls, category-matched in-stock ingredient swap/gram adjustment, and live daily/plan nutrition summaries |
| 1.5.0 | 2026-12-23 | Vojtech Sildberger | Documented collapsible Diary entry form with active meal-plan portion picker, quick 1x/2x/3x daily portion splitting presets and custom slot validation, all initial seeded foods approved by default, and removal of frontend Supabase config controls |
| 1.6.0 | 2026-12-23 | Vojtech Sildberger | Documented collapsible Community Commercial Products list, 1-line `NELZE OVĚŘIT` safety clarity explanations, and Stock lot partial gram deduction & two-step full removal with active reservation warnings |
