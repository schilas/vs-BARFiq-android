# AURA UX & UI Application Guidelines

> **Brand Authority:** AURA brand tokens (`design-tokens.json`) override generic framework or archetype defaults whenever they conflict. Every interface should embody **Minimal. Tech-Driven. Natural.**—calm, breathable, and engineered for low cognitive load.

## 1. Interaction Principles & Cognitive Ergonomics (Hick's Law)
Reaction time grows logarithmically with simultaneous choices (`RT = a + b × log₂(n + 1)`). Reduce cognitive friction by structuring choices rather than stripping away capability:
- **Fewer Simultaneous Choices:** Surface the single primary action per screen or card; tuck secondary or infrequent actions into overflow menus or drawers.
- **Categorize Before Cutting:** Group related options under clear, mutually exclusive labels—five distinct choices outperform three vague ones.
- **Progressive Disclosure & Smart Defaults:** Show essential defaults first and reveal advanced controls on demand. Pre-select high-frequency defaults where safe.
- **Per-Surface Limits:**
  - **Onboarding:** Present one clear decision or step per screen instead of multi-question forms.
  - **Navigation Bars:** Limit top-level items to **at most 5**; route secondary destinations to a drawer or settings menu.
  - **Forms:** Place required fields first, group related inputs logically, and defer optional inputs.
  - **Lists & Search:** Use pagination or progressive loading instead of rendering overwhelming unbounded sets at once.

## 2. AURA Screen & Component Patterns

### Onboarding & Splash Screens
- **Background:** Deep gradient from **Phthalo Green (`#0A5E4E`)** to **Forest Depth (`#093B33`)**.
- **Logo & Accent:** **Champagne Gold (`#D8C08A`)**.
- **Primary Action:** Bold **Champagne Gold (`#D8C08A`)** CTA button with **Onyx (`#071B1E`)** text (`9.98:1` contrast).
- **Flow:** One focal headline (`Space Grotesk`), concise supporting copy (`Inter`), and one primary CTA per step.

### Dashboard & Content Cards
- **Background:** **Sand (`#F0EDE4`)** for clean, breathable surfaces that reduce eye strain—avoid stark pure white (`#FFFFFF`).
- **Body & Card Text:** **Onyx (`#071B1E`)** in **Inter** (`15.14:1` contrast).
- **Primary Numbers, Stats & Chart Labels:** **Space Grotesk** with `font-variant-numeric: tabular-nums` for crisp alignment and visual comparison.
- **Accents & Graphs:** **Phthalo Green (`#0A5E4E`)** and **Champagne Gold (`#D8C08A`)** for data visualization and key highlights.
- **Empty & Async States:** Reserve card dimensions (`CLS < 0.1`) with skeleton/shimmer placeholders during loads, and display clear guidance + next action when data is empty.

### Navigation Bar
- **Background:** **Phthalo Green (`#0A5E4E`)** or **Onyx (`#071B1E`)** with consistent placement across all top-level screens.
- **Item Cap & Labeling:** Maximum **5** top-level destinations; pair **both icon and text label** for discoverability.
- **Active Item:** **Champagne Gold (`#D8C08A`)** icon and indicator.
- **Inactive Items:** **Sand (`#F0EDE4`)** at **50% opacity** (prefer **Onyx `#071B1E`** bar background when small inactive text labels need higher contrast).
- **Back & Deep Links:** Preserve scroll position and active filters on Back navigation; keep key destinations reachable via direct URLs/deep links.

## 3. Priority-Ordered UX Standards

### Priority 1 — Accessibility (CRITICAL)
- **Color Contrast:** Maintain `>= 4.5:1` for normal text and `>= 3:1` for large text, icons, and UI borders:
  - **High-contrast body/UI pairs:** `Onyx #071B1E` on `Sand #F0EDE4` (`15.14:1`), `Onyx #071B1E` on `Champagne Gold #D8C08A` (`9.98:1`), `Sand #F0EDE4` on `Onyx #071B1E` (`15.14:1`), `Sand #F0EDE4` on `Forest Depth #093B33` (`10.65:1`), `Sand #F0EDE4` on `Phthalo Green #0A5E4E` (`6.59:1`), `Phthalo Green #0A5E4E` on `Sand #F0EDE4` (`6.59:1`).
  - **Guardrail:** `Champagne Gold #D8C08A` on `Phthalo Green #0A5E4E` is `4.34:1`—use it for icons, borders, active indicators, and large/display text, not small body copy (use `Sand #F0EDE4` for body copy on `#0A5E4E`, or pair `#D8C08A` with `Forest Depth #093B33` at `7.02:1`).
- **Focus States:** Render a clear visible focus ring (e.g., `Champagne Gold #D8C08A` or `Phthalo Green #0A5E4E` depending on surface) on keyboard/accessibility focus; never suppress outlines without a visible replacement.
- **Semantics & Order:** Maintain logical heading hierarchy (`h1 -> h2 -> h3`), match tab/screen-reader order to visual order, provide `alt` text for meaningful images, and add descriptive `aria-label` / content descriptions to icon-only buttons.
- **Non-Color Signals:** Never convey status, errors, or chart series through color alone—pair with icons, text labels, or patterns.

### Priority 2 — Touch, Interaction & Component States (CRITICAL)
- **Touch Target Size:** Minimum `44×44px` (`44×44pt` iOS / `48×48dp` Android) for all interactive controls.
- **Interaction Feedback:** Use click/tap for primary actions; apply `cursor-pointer` on clickable web elements.
- **Stable Hover & Pressed States:** Transition color, opacity, or subtle elevation (`150–300ms`); avoid scale transforms that shift layout bounds.
- **Loading & Disabled States:** Disable buttons and show progress feedback during async actions; style disabled controls with `0.38–0.5` opacity and non-interactive cursor.

### Priority 3 — Layout, Spacing & Typography Ergonomics (HIGH)
- **4px Spacing Grid:** Anchor spacing on a `4px` base unit (`sm: 8px`, `md: 16px`, `lg: 24px`).
- **Safe Areas & Scroll Safety:** Respect device notches, system bars, and fixed nav/CTA heights so content is never clipped or overlapped. Prevent unintended horizontal scrolling.
- **Responsive Text & Flex Safety:** Use `min-w-0` on flex children to allow proper truncation; keep mobile body text (`Inter`) at `>= 16px`, line-height `1.5–1.75`, and long-form reading width at `65–75` characters.
- **Typographic Polish:** Use `Space Grotesk` with `text-wrap: balance`/`pretty` on headings and `tabular-nums` on metrics; use `…` (`U+2026`), proper curly quotes, and `font-display: swap`.

### Priority 4 — Motion & Performance (HIGH / MEDIUM)
- **Micro-Interaction Timing:** Keep transitions crisp (`150–300ms`) and animate only `transform` and `opacity` (never `width`/`height`).
- **Reduced Motion:** Honor `prefers-reduced-motion` by minimizing or disabling non-essential motion.
- **Rendering Performance:** Use `WebP`/`AVIF` with lazy loading, reserve space for dynamic content (`CLS < 0.1`), and apply `content-visibility: auto` / virtualized lists for `>= 50` items.

### Priority 5 — Forms & Feedback (MEDIUM)
- **Labels & Structure:** Every input requires a visible `<label>` (never placeholder-only) sharing its hit target, plus clear required indicators and persistent helper text for complex formats.
- **Validation & Error Recovery:** Validate inline on blur, place clear error messages directly beneath the field stating both **cause and fix**, and auto-focus the first invalid field on submit failure.
- **Input Ergonomics:** Use semantic input types (`email`, `tel`, `number`), `autocomplete` attributes, `spellcheck="false"` on technical codes/emails, show/hide toggles for passwords, and **never block paste**.
- **Destructive Safety & Toasts:** Require confirmation dialogs before destructive actions, support **undo** for bulk/destructive changes when possible, and auto-dismiss non-blocking toasts in `3–5s`.

### Priority 6 — Charts & Data Visualization (LOW)
- **Palette & Accessibility:** Use **Phthalo Green (`#0A5E4E`)** and **Champagne Gold (`#D8C08A`)** supplemented with patterns, shapes, or direct data labels (avoid red/green-only distinctions).
- **Clarity & Alternatives:** Show a visible legend, label axes with units, provide hover/tap tooltips with exact values, reflow or simplify charts on small screens, and offer a sortable accessible data-table alternative.

### Priority 7 — Iconography Discipline
- Use crisp, consistent SVG/vector icons (`24×24` viewBox) aligned with AURA's geometric aesthetic—never use emojis (`🎨`, `🚀`, `⚙️`) as UI icons.

## 4. Pre-Delivery UX Checklist
- [ ] **Hick's Law:** Primary action is unmistakable; nav has `<= 5` items; complex flows use progressive disclosure.
- [ ] **Brand Tokens:** Only AURA hex colors (`#0A5E4E`, `#D8C08A`, `#093B33`, `#F0EDE4`, `#071B1E`), `Space Grotesk`, and `Inter` are used; light cards use `Sand #F0EDE4` instead of stark white.
- [ ] **Contrast & A11y:** Text contrast `>= 4.5:1`, icon/UI contrast `>= 3:1`, visible focus rings, proper `aria-label`/labels, and reduced-motion support.
- [ ] **Touch & Layout:** Targets `>= 44×44px` (`48×48dp` Android), safe areas respected, `4px` spacing grid maintained, and zero horizontal overflow or `CLS >= 0.1`.
- [ ] **No Visual Anti-Patterns:** Vector SVG icons only (no UI emojis), stable state transitions (no layout jitter), and helpful empty/loading/error states.