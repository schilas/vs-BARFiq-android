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

BARFiq deterministically calculates daily energy (`MER kcal/day`), daily BARF portion (`g/day`), Ca:P ratio targets, and micronutrient ranges. Updating weight or activity creates a new profile version without altering past feeding records.

### Configuring Allergies, Intolerances, and Safety Rules

1. Under **Alergie, intolerance a omezení**, choose a restriction type:
   - **Hard blocking rules:** `Potvrzená alergie`, `Podezření na alergii`, `Intolerance`, `Veterinární zákaz`.
   - **Soft rule:** `Preference (měkké)` (deprioritized in auto-plans, never treated as a medical ban).
2. Choose an allergen group (such as Poultry, Beef, Fish, Dairy, Egg, or Grains) and add optional notes.
3. Click **Přidat omezení**.

> **Warning:** Whenever you add or edit a dog's restrictions, BARFiq automatically scans future meal plans and marks any affected plan as **Vyžaduje revizi** (`NEEDS_REVIEW`). Historical feeding snapshots are never modified.

### Recording Weight, Stool Scores, Vet Visits, and Exporting PDF

1. Log new weigh-ins under the weight table to track weight progression alongside BCS.
2. Log stool quality (1-7 scale, ideal 2-3), symptoms, medications, vaccinations, or vet visits, with optional compressed medical report photos.
3. Click **Stáhnout PDF pro veterináře** to generate and download a structured veterinary summary containing dog details, allergies, weight trend, recent health events, and Layer 1 / Layer 2 nutrition averages.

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

1. Search and select a freezer stock portion, USDA raw ingredient, commercial product, or recipe.
2. Enter the actual fed grams, date/time, and optional notes.
3. If an item carries a `ZAKÁZÁNO` or `NELZE OVĚŘIT` badge, BARFiq blocks submission until you explicitly confirm the manual override checkbox.
4. Click **Zapsat krmení**.

> **Tip:** Logging a freezer stock portion saves an immutable **Neměnný snapshot** and deducts stock using a unique operation key so reconnecting offline never deducts the same meal twice.

### Reading Layer 1 Micronutrients and Layer 2 Bioactives

- **Vrstva 1 (Přesné mikroživiny):** Shows daily averages across 1, 7, or 30 days for Ca, P, Ca:P ratio, Mg, K, Na, Fe, Zn, Cu, Mn, I, Se, Vitamins A/D/E/K/B1/B2/B6/B12, and Omega 3/6. When a food lacks a lab value, BARFiq displays **neznámé** (`unknown`) rather than a misleading zero.
- **Vrstva 2 (Funkční a bioaktivní látky):** Tracks serving frequency for antioxidants, probiotics, joint collagen, soluble/insoluble fiber, digestive enzymes, and marine omega sources, highlighting groups missing over the selected window.

## Weekly Meal Planning and Shopping Lists

Open **Plánovač** (Planner).

1. Pick a start date and click **Automaticky sestavit 7 dní** to generate a deterministic 7-day plan that prioritizes suitable household stock by earliest expiry (FEFO) and strictly excludes all `ZAKÁZÁNO` and `NELZE OVĚŘIT` items.
2. Add custom meals manually or click **Optimalizovat plán** to replace flagged items after an allergy change.
3. Click **Vytvořit nákupní seznam** to sum all safe ingredients needed for the plan and subtract safe on-hand stock.
4. Check off purchased items and optionally type actual paid prices (pricing is strictly optional and never blocks planning).

## Managing Freezer Stock and Batching Recipes

Open **Zásoby** (Stock).

- Filter packs across **Mrazák** (Freezer), **Lednice** (Fridge), and **Spíž** (Pantry). Items are ordered automatically by soonest expiration date (FEFO) with banners for expiring packs and low household supply.
- Build versioned household recipes by adding raw ingredients and gram amounts, then click **Vyrobit dávku do skladu** with your actual post-prep yield weight and portion count to create a tracked freezer lot.

## Community Catalog, Recipes, and Household Sharing

Open **Katalog a účet** (Catalog & Account).

### Adding and Verifying Community Commercial Products

1. Fill in brand, product type, name, primary ingredient or label text, and optional compressed label photo.
2. Check **Obsahuje obecné živočišné deriváty** if the label uses vague declarations so the safety engine marks it `NELZE OVĚŘIT`.
3. Submitted products go live immediately with the **Čeká na schválení** (`PENDING_REVIEW`) badge.
4. Products promote automatically to **Ověřený komunitní údaj** (`VERIFIED`) once 3 independent users confirm accuracy (self-confirmations are blocked) or a system administrator approves them.
5. Anyone can flag inaccuracies with **Nahlásit chybu**.

### Sharing a Household and Connecting Cloud Sync

- **Roles:** `OWNER` (full household administration), `ADMIN` (can invite members and manage data), and `MEMBER` (can log meals, manage dogs, stock, and plans).
- Create an invite code for a family member or join an existing household with a code.
- BARFiq runs 100% offline-first using local browser storage, keeping active dogs, current stock, and the last 90 days of synced logs locally. To sync across devices, enter your Supabase Project URL and Publishable Key in the **Propojení Supabase** panel.

## Troubleshooting

- **Button to enter app is disabled on the Legal Consent screen:** You must check the consent confirmation checkbox before **Potvrdit souhlas a vstoupit** activates.
- **Older feedings (> 90 days) are not visible offline:** BARFiq intentionally keeps only the last 3 months of synced history on-device to stay fast and light; click **Načíst starší historii (nad 3 měsíce online)** in the Diary when connected to Supabase.
- **A commercial mix never appears in automatic weekly plans:** Check its safety badge. Any product marked `NELZE OVĚŘIT` (incomplete composition or generic animal derivatives) or `ZAKÁZÁNO` is excluded by hard safety rules.

## Document History

| Version | Date (YYYY-MM-DD) | Author / Contributor | Description of Changes |
| :--- | :--- | :--- | :--- |
| 1.0.0 | 2026-12-02 | Vojtech Sildberger | Initial user documentation covering all BARFiq v2.0 workflows |
