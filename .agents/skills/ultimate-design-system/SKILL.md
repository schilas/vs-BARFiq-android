---
name: ultimate-design-system
description: Master UI/UX and Frontend Design Engineering Skill. Synthesizes UI/UX Pro Max intelligence, Hick's Law cognitive ergonomics, Fantasy Brand Identity governance, Emil Kowalski tactile motion, high-end agency visual polish, anti-slop creative direction, semantic CSS token architecture, and strict web accessibility compliance. Use whenever designing, architecting, building, reviewing, or auditing frontend interfaces, components, or complete web applications.
---
Brand precedence: `fantasy-brand-identity` overrides any conflicting guidance below.

# Ultimate Design System & UI/UX Engineering Guide

## 1. Governance & Precedence Architecture

When making design, architectural, and component implementation decisions, apply this strict precedence order:

```
┌─────────────────────────────────────────────────────────────────┐
│ TIER 1 (TOP PRIORITY): UI/UX PRO MAX + HICK'S LAW               │
│ • Cognitive ergonomics & decision speed: RT = a + b·log₂(n + 1) │
│ • Single Primary Action Rule & Rule of 3–5 choices              │
│ • Comprehensive UI/UX style selection, heuristics & patterns    │
└────────────────┬────────────────────────────────────────────────┘
                 │ strictly governs
┌────────────────▼────────────────────────────────────────────────┐
│ TIER 2 (BRAND LAW - ZERO CONFLICT): FANTASY BRAND IDENTITY       │
│ • Charcoal (#0F151A), Smoky Black (#0B0805), Dark Slate (#182026)│
│ • Signal Red (#E50909) CTA, Antique Gold (#E1B77E), Bronze (#C09472)│
│ • Cinzel/Trajan/Heavy Serif headings + Noto Sans/Inter body     │
│ • Subtle 4px radius (toolset) / angular clipped corners (game)  │
│ • Epic Guide voice: second person ("you"), active verbs, no fluff│
└────────────────┬────────────────────────────────────────────────┘
                 │ informs
┌────────────────▼────────────────────────────────────────────────┐
│ TIER 3 (CRAFT & POLISH): EMIL POLISH + HIGH-END TASTE + A11Y    │
│ • Physical spring dynamics & tactile micro-interactions         │
│ • Anti-slop creative direction, Thesis Hero & Signature Element │
│ • Asymmetric Bento Grids & concentric inner/outer radii         │
│ • Strict WCAG 2.1 AA/AAA compliance & semantic HTML5 hygiene    │
└─────────────────────────────────────────────────────────────────┘
```

> [!IMPORTANT]
> **Conflict Resolution Law**:
> 1. **Brand Identity tokens provide the inviolable foundation**: Brand colors (`#0F151A`, `#0B0805`, `#182026`, `#F4EFE4`, `#E1B77E`, `#C09472`, `#E50909`), typography (Cinzel/Trajan/Heavy Serif and Noto Sans/Inter), and brand component geometries strictly override exploratory or generic archetype defaults.
> 2. **Style archetypes** (e.g. Minimalist Editorial, Precision Bento, Technical High-End Dark) determine the *compositional structure* and density, but must always draw from brand tokens.
> 3. **Visual flair is strictly subordinate to Hick's Law**: An interface that looks impressive but creates decision paralysis or cognitive overload is a failed design.

---

## 2. Cognitive Ergonomics: Hick's Law Engine (Top Priority)

Hick's Law establishes that reaction and decision time grows logarithmically with the number and complexity of choices presented:
$$RT = a + b \cdot \log_2(n + 1)$$

Where $RT$ is reaction time, $n$ is the number of simultaneous options, and $a/b$ are cognitive constants.

Every screen, page, modal, card, and navigation bar must enforce these 6 cognitive rules:

### Rule 2.1: The Single-Primary-Action Imperative
* **Exactly 1 primary action** per viewport or major visual section.
* All other actions must be hierarchically downgraded:
  * **Primary CTA**: High-contrast solid container (Signal Red `#E50909` toolset CTA or Warm Parchment `#F1E5CE` game CTA), prominent visual weight.
  * **Secondary Action**: Subdued outline/ghost button or tinted surface with subtle border.
  * **Tertiary Action**: Plain text link with focus state or overflow icon menu (`...`).
* **Never place two primary buttons side by side** (e.g. never pair "Save" and "Submit" with equal visual weights).

### Rule 2.2: The Rule of 3–5 Choices
* **Top-level navigation**: Limit to **5 to 7** primary items max. Group secondary destinations into an accessible drawer or categorized menu.
* **Filter groups**: Surface the top **3 to 5** most frequent filters upfront; tuck advanced/niche filters behind a collapsible "More Filters" disclosure.
* **Pricing & tier comparisons**: **3 tiers** is the cognitive sweet spot. More creates analysis paralysis. Always visually highlight exactly one as "Recommended" or "Most Popular".
* **Bottom navigation (Mobile)**: Maximum **5 items**, each with both an SVG icon and a descriptive text label.

### Rule 2.3: Progressive Disclosure Framework
* Break multi-step complex tasks into guided, linear steps (one decision per step) rather than presenting a daunting 20-field wall.
* Never render conditional inputs until their parent condition is active (e.g. reveal billing address only when "Same as shipping address" is unchecked).
* Complex data dashboards must display summary KPI cards first, with interactive drill-down on click rather than dumping full tables on initial load.

### Rule 2.4: Search Over Scrolling for $n > 7$
* Any dropdown, select, or menu with more than 7 options **must** provide instant fuzzy search / typeahead filtering.
* Global navigation across multi-surface systems must provide a Command Palette (`Cmd + K` / `Ctrl + K`).

### Rule 2.5: Opinionated Defaults & Smart Scaffolding
* Default to the safest, most common, or optimal option to eliminate the choice entirely for 80% of users.
* Provide smart placeholders and semantic `autocomplete` attributes (`email`, `tel`, `address-line1`) to minimize typing friction.

---

## 3. Brand Identity Governance & Token Architecture

All styles, components, and layouts must strictly consume the design tokens derived from the **fantasy-brand-identity** guidelines. Never construct bright light-mode themes.

### 3.1 Color Palette & Token Roles

```css
:root {
  /* Brand Background Core */
  --bg-canvas-toolset: #0F151A;   /* Near Black Charcoal */
  --bg-canvas-game: #0B0805;      /* Smoky Black Brown */
  --bg-surface: #182026;          /* Dark Slate panels & cards */
  --bg-shadow-warm: #2A1B13;      /* Burnt Umber warmth */

  /* Text Colors */
  --text-primary: #F4EFE4;        /* Warm Ivory for headings */
  --text-secondary: #C9CED0;      /* Soft Grey for body copy */
  --text-muted: #8D9395;          /* Stone Grey metadata */

  /* Ornament & Borders */
  --ornament-gold: #E1B77E;       /* Antique Gold lines, dividers, accents */
  --border-bronze: #C09472;       /* Aged Bronze frames and borders */
  --fill-parchment: #F1E5CE;      /* Warm Parchment fills & badges */

  /* Conversion & Utility */
  --action-primary-bg: #E50909;   /* Conversion Signal Red CTA */
  --action-primary-fg: #FFFFFF;
  --action-primary-hover: #B80707;
  --panel-utility: #5BA6A7;       /* Mystic Teal panel */

  /* Magic & Effects */
  --magic-blue: #054E5A;          /* Deep Arcane Blue */
  --magic-orange: #C03627;        /* Infernal Orange */
  --magic-violet: #9E1F63;        /* Occult Violet */

  /* Geometry & Rhythm */
  --space-unit: 4px;              /* Base 4px rhythm */
  --radius-toolset: 4px;          /* Subtle rounded corners for toolset buttons/cards */
  --radius-game: 0px;             /* Angular clipped corners for game elements */

  /* Shadows & Vignettes */
  --shadow-vignette: 0 4px 20px rgba(11, 8, 5, 0.85);
  --shadow-warm-panel: 0 2px 12px rgba(42, 27, 19, 0.4);
}
```

### 3.2 Typography Architecture
* **Game Headings (H1–H3):** **Cinzel**, **Trajan**, **Garamond Display**, serif.
  * Format: Title Case, mix Antique Gold (`#E1B77E`) highlights with Warm Ivory (`#F4EFE4`). Max 2 lines.
* **Toolset Headings:** **Heavy Serif**, serif.
* **Body and UI:** **Noto Sans**, **Inter**, sans-serif.
  * Body Text: Soft Grey (`#C9CED0`), Regular, readable line length (`max-w-[65ch]`).
  * Eyebrow Labels: All-caps sans or small serif with wide tracking.
* **Numbers & Tabular Data:** Always apply `font-variant-numeric: tabular-nums` to prevent jitter on counter updates.

### 3.3 Logotype & Iconography Integrity
* **Logotype Constraints**:
  * Anchored by a metallic claw-like vertical sigil (gold, dimensional, symmetrical) on rich dark backgrounds.
  * In tool navigation, uses a clean, modern logotype variant.
* **Vector Iconography & Spell Glyphs**:
  * Spell glyphs follow functional diagram logic (concentric circles, `stroke="currentColor" fill="none" stroke-width="4"`).
  * Navigation icons: clean vector glyphs (Hamburger, Logo, Cart, Grid) supported with text labels or tooltips. Never icon-only navigation without labels.
  * **Strict Ban on Emojis**: Never use emojis (🚀, 💡, ⚙️) as UI icons. Always use vector SVGs.

### 3.4 Voice, Tone & Microcopy Standards
* **Voice Archetypes**: The Epic Storyteller, The Helpful Game Facilitator, The Expert Party Member.
* **Second Person**: Always speak directly to the user using "you", "your", and "yours".
* **Action Verbs**: Drive action with active verbs: *start*, *create*, *choose*, *play*, *run*, *build*, *gather*, *adventure*, *prep*.
* **Headline Strategy**: Title Case, short and declarative ("Prep Less. Play More.").
* **No Lore Bloat**: Do not drown tool explanations in dense fantasy jargon. Never use flat sterile corporate copy.

---

## 4. UI/UX Pro Max Intelligence Engine

### 4.1 Ten Priority Tiers

| Priority | Category | Critical Requirements |
| :--- | :--- | :--- |
| **1** | **Accessibility (CRITICAL)** | Minimum 4.5:1 text contrast ratio; visible focus rings (`:focus-visible`); ARIA landmarks; semantic heading hierarchy (H1 $\rightarrow$ H2 $\rightarrow$ H3). |
| **2** | **Touch & Interaction (CRITICAL)** | Minimum $44 \times 44\text{px}$ touch targets; disable buttons during async submits; clear error message near problem; `cursor-pointer` on interactives. |
| **3** | **Performance (HIGH)** | Image optimization (WebP/AVIF, lazy loading); respect `prefers-reduced-motion`; CLS $< 0.1$; `font-display: swap`; batch DOM reads. |
| **4** | **Layout & Responsive (HIGH)** | Viewport meta set; min 16px body text on mobile; no horizontal overflow; 4px spacing rhythm; `min-h-[100dvh]` for full-height heroes. |
| **5** | **Typography & Color (MEDIUM)** | 1.5–1.75 line-height for body; max 65ch line length; Cinzel/Trajan/Heavy Serif headlines paired with Noto Sans/Inter UI; `tabular-nums` on metrics; smart quotes. |
| **6** | **Animation (MEDIUM)** | 150–300ms micro-interactions; hardware-accelerated `transform`/`opacity`; skeleton screens over spinners. |
| **7** | **Style Selection (MEDIUM)** | Match style to product archetype; maintain single visual theme per page; SVG icons only. |
| **8** | **Forms & Feedback (MEDIUM)** | Visible labels above inputs; inline error feedback below; paste allowed (never preventDefault on paste); password show/hide toggle. |
| **9** | **Navigation Patterns (HIGH)** | Max 5–7 top nav items; max 5 bottom nav items with text + icon; predictable back button preserving scroll & filters; Cmd/Ctrl+click native `<a>` tags. |
| **10** | **Charts & Data (LOW)** | Match chart type to data type; accessible color palettes (never red/green only); provide data table alternative; interactive hover tooltips with exact values. |

### 4.2 Style Selection Matrix

| Product Archetype | Recommended Style | Aesthetic Execution & Rules |
| :--- | :--- | :--- |
| **Industrial / Engineering SaaS** | **Precision Swiss / Refined Clean** | Dark slate canvas, Heavy Serif titles, tight 4px grid rhythm, subtle 4px borders, high data density. |
| **Campaign Dashboard & Toolset** | **Accessible Tabletop Tool Mode** | Near Black Charcoal canvas (`#0F151A`), Dark Slate panels (`#182026`), clean modular grids, tabular data, clear status indicators. |
| **Executive & Investor Portal** | **Editorial Luxury** | Expansive whitespace, Cinzel/Trajan display headings, rich fantasy artwork, quiet confidence. |
| **Operations Dashboard** | **Precision Bento Grid** | Asymmetric bento cards, tabular metrics, 1-click drill downs, clear primary CTA per card group. |

### 4.3 Anti-Slop Creative Rules (Banned AI Tropes)
* **BANNED**: Generic purple/cyan radial gradient blobs floating on dark cards.
* **BANNED**: Meaningless 3D geometric shapes/floating spheres in hero sections.
* **BANNED**: Endless nested cards (cards inside cards inside cards). Flatten containers into structured dividers (`border-t`, `divide-y`) and whitespace.
* **BANNED**: Centered, vague headline slop ("Empowering Next-Gen Industrial Solutions").
* **BANNED**: Eyebrow label overuse. Maximum **1 eyebrow label per 3 sections**.
* **BANNED**: Alternating zigzag layout more than 2 sections in a row.

---

## 5. Emil Kowalski Interaction & Motion Engineering

Animations must feel physical, responsive, and tactile. Interface elements must behave like real physical objects with weight and resistance.

### 5.1 Physical Motion & Custom Spring Dynamics
* Always use **physics springs** or snappy cubic beziers over linear or sluggish ease-in-out curves.
* Standard curves:
  ```css
  /* Strong ease-out for entering UI interactions (starts fast, feels instant) */
  --ease-out-snappy: cubic-bezier(0.16, 1, 0.3, 1);

  /* iOS-like drawer / sheet curve */
  --ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);

  /* Exit curve (snappy dismissal) */
  --ease-exit: cubic-bezier(0.4, 0, 1, 1);
  ```
* **Never use `ease-in` for UI animations**: It delays the initial movement—the exact moment the user is watching—making the interface feel sluggish.
* **UI animations must stay under 300ms**: Button press (100–160ms), tooltips/popovers (125–200ms), dropdowns (150–250ms), modals (200–300ms).

### 5.2 Tactile Press & Hover Feedback
Every interactive element must provide instant physical confirmation:
```css
/* Button Tactile Micro-Interactions */
.btn-primary {
  background-color: var(--action-primary-bg);
  color: var(--action-primary-fg);
  border-radius: var(--radius-toolset);
  padding: 12px 24px;
  font-family: 'Noto Sans', 'Inter', sans-serif;
  font-weight: 500;
  transition: transform 160ms var(--ease-out-snappy),
              background-color 160ms ease,
              box-shadow 160ms ease;
  transform: translateY(0) scale(1);
}

.btn-primary:hover {
  background-color: var(--action-primary-hover);
  transform: translateY(-1px);
}

.btn-primary:active {
  background-color: var(--action-primary-active);
  transform: translateY(1px) scale(0.98); /* Tactile compression */
}
```

### 5.3 Polish Rules for Component Craft
1. **Never animate from `scale(0)`**: Elements appearing from nothing look artificial. Animate from `scale(0.95)` with `opacity: 0`.
2. **Origin-aware Popovers**: Set `transform-origin` to match the trigger location so menus expand out from where the user clicked. (Exception: Modals stay centered).
3. **Subsequent Tooltips**: After the initial tooltip delay, hovering adjacent tooltips must open them **instantly** (`transition-duration: 0ms`).
4. **CSS Transitions over Keyframes**: Use transitions for dynamic UI so mid-flight interruptions retarget smoothly without jumping to zero.
5. **Optical Border Contrast in Dark Mode**:
   ```css
   [data-theme='dark'] .card {
     background: var(--bg-surface);
     border: 1px solid var(--border-subtle);
     box-shadow: 
       inset 0 1px 0 0 rgba(255, 255, 255, 0.08), /* Top highlight reflecting ceiling light */
       0 4px 12px -2px rgba(0, 0, 0, 0.5);        /* Ambient shadow */
   }
   ```

### 5.4 Mandatory Reduced Motion Support
```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
```

---

## 6. Layout Craft: Asymmetric Bento & Concentric Geometry

Avoid cookie-cutter 3-column Bootstrap card rows. Construct visual tension and hierarchy using **Bento Grid Hierarchies**:

```
┌──────────────────────────────────────────────┬─────────────────────────┐
│ PRIMARY HERO CELL (2 cols wide)              │ STAT CELL A (1 col)     │
│ • Telemetry / Key Feature Demonstration      │ • Tabular KPI + spark   │
│ • Interactive preview container              ├─────────────────────────┤
│                                              │ STAT CELL B (1 col)     │
│                                              │ • Status badge + list   │
├─────────────────────────┬────────────────────┴─────────────────────────┤
│ SECONDARY CELL C (1 col)│ WIDE INTEGRATION CELL D (2 cols wide)        │
│ • Operational parameters│ • Horizontal architectural breakdown         │
└─────────────────────────┴──────────────────────────────────────────────┘
```

### Concentric Radius Law
When nesting cards inside containers, match the corner curves geometrically:
$$\text{Inner Radius} = \max(0, \text{Outer Radius} - \text{Padding})$$
*If outer container padding is `16px` and outer radius is `16px`, inner card radius must be `0px` to maintain optical harmony.*

### Mobile Collapse (< 768px)
* All multi-column grids collapse to a clean single column (`grid-cols-1`).
* Full-height sections must use `min-h-[100dvh]`, never `h-screen` (iOS Safari address bar jump prevention).
* No horizontal scroll on mobile viewports.

---

## 7. Web Interface Compliance & Accessibility Linter

Every component and page must satisfy this strict compliance audit:

### 7.1 Semantic HTML5 Hierarchy
* [ ] Exactly **one `<h1>`** per page.
* [ ] Navigation wrapped in `<nav aria-label="...">`.
* [ ] Landmark regions present: `<header>`, `<main>`, `<footer>`, `<aside>`, `<section>`.
* [ ] Buttons for actions (`<button type="button">`), anchors for URL changes (`<a href="...">`). Never place click handlers on `<div>` or `<span>`.

### 7.2 Form & Input Hygiene
* [ ] Every `<input>`, `<select>`, `<textarea>` has a matching `<label for="id">` or `aria-labelledby`.
* [ ] Persistent helper text below inputs; error messages programmatically linked via `aria-describedby="err-id"`.
* [ ] Inputs provide explicit `autocomplete` attributes.
* [ ] Touch targets are at least **`44px × 44px`** on mobile/touch interfaces.
* [ ] Pasting is never blocked (`preventDefault` on paste is strictly prohibited).

### 7.3 Visual Contrast & Focus Rings
* [ ] Normal text contrast ratio $\ge 4.5:1$ against background (WCAG AA).
* [ ] Large text ($\ge 18\text{pt}$ or bold $\ge 14\text{pt}$) contrast $\ge 3:1$.
* [ ] Focus visibility is never suppressed (`outline: none` without visible replacement is strictly banned):
  ```css
  :focus-visible {
    outline: 2px solid var(--border-focus);
    outline-offset: 2px;
  }
  ```

---

## 8. Master Pre-Flight Verification Checklist

Run this comprehensive checklist before delivering any UI code or component:

```markdown
- [ ] 1. HICK'S LAW & COGNITIVE LOAD:
      • Is there exactly ONE primary CTA visible in this view?
      • Are choices kept within 3 to 5 options, with advanced features progressively disclosed?
      • If selecting from > 7 options, is typeahead search provided?

- [ ] 2. BRAND IDENTITY INTEGRITY:
      • Are all colors derived from `fantasy-brand-identity` tokens (Charcoal #0F151A, Dark Slate #182026, Signal Red #E50909, Antique Gold #E1B77E, Aged Bronze #C09472)?
      • Is the background dark (no light-mode themes)?
      • Are headlines in Cinzel/Trajan/Garamond Display or Heavy Serif, and body/UI in Noto Sans/Inter?
      • Is the voice second person ("you"), active, and free of lore bloat?

- [ ] 3. TACTILE POLISH (EMIL KOWALSKI):
      • Do pressable elements compress on :active (`scale(0.98)` / `-translate-y-[1px]`)?
      • Are animations under 300ms using custom ease-out curves (zero `ease-in` for UI)?
      • Do numbers use `font-variant-numeric: tabular-nums`?

- [ ] 4. AESTHETIC TASTE & ANTI-SLOP:
      • Are generic AI purple glows and floating spheres eliminated?
      • Is there a clear Thesis Hero and a single memorable Signature Element?
      • Are cards flat with dividers rather than endless nested containers?

- [ ] 5. WEB COMPLIANCE & ACCESSIBILITY:
      • Does text contrast meet WCAG 2.1 AA (≥ 4.5:1)?
      • Are focus rings clearly visible on keyboard tab navigation?
      • Are real `<button>` and `<a>` elements used?
      • Does the interface honor `prefers-reduced-motion`?
```
