---
name: ui-ux-pro-max
description: Comprehensive design guide for web and mobile applications. Contains 50+ styles, 161 color palettes, 57 font pairings, 99 UX guidelines, and 25 chart types across 10 technology stacks. Searchable database with priority-based recommendations.
---
Brand precedence: `fantasy-brand-identity` overrides any conflicting guidance below.

# UI/UX Pro Max - Design Intelligence

Comprehensive design guide for web and mobile applications. Contains 50+ styles, 161 color palettes, 57 font pairings, 99 UX guidelines, and 25 chart types across 10 technology stacks. Searchable database with priority-based recommendations.

## When to Apply
Reference these guidelines when:

- Designing new UI components or pages
- Choosing color palettes and typography
- Reviewing code for UX issues
- Building landing pages or dashboards
- Implementing accessibility requirements

## Rule Categories by Priority

| Priority | Category | Impact | Domain |
| :--- | :--- | :--- | :--- |
| 1 | Accessibility | CRITICAL | ux |
| 2 | Touch & Interaction | CRITICAL | ux |
| 3 | Performance | HIGH | ux |
| 4 | Layout & Responsive | HIGH | ux |
| 5 | Typography & Color | MEDIUM | typography, color |
| 6 | Animation | MEDIUM | ux |
| 7 | Style Selection | MEDIUM | style, product |
| 8 | Forms & Feedback | MEDIUM | ux |
| 9 | Navigation Patterns | HIGH | ux |
| 10 | Charts & Data | LOW | chart |

## Quick Reference

### 1. Accessibility (CRITICAL)
- **color-contrast** - Minimum 4.5:1 ratio for normal text
- **focus-states** - Visible focus rings on interactive elements
- **alt-text** - Descriptive alt text for meaningful images
- **aria-labels** - aria-label for icon-only buttons
- **keyboard-nav** - Tab order matches visual order
- **form-labels** - Use label with for attribute
- **heading-hierarchy** - Logical heading order (h1 -> h2 -> h3)

### 2. Touch & Interaction (CRITICAL)
- **touch-target-size** - Minimum 44x44px touch targets
- **hover-vs-tap** - Use click/tap for primary interactions
- **loading-buttons** - Disable button during async operations
- **error-feedback** - Clear error messages near problem
- **cursor-pointer** - Add cursor-pointer to clickable elements

### 3. Performance (HIGH)
- **image-optimization** - Use WebP/AVIF, srcset, lazy loading
- **reduced-motion** - Check prefers-reduced-motion
- **content-jumping** - Reserve space for async content
- **layout-shift** - Maintain CLS < 0.1; reserved space for dynamic content
- **content-visibility** - Use content-visibility: auto for large lists (≥50 items)
- **no-layout-reads** - Avoid getBoundingClientRect in render; batch DOM reads
- **font-display** - Use font-display: swap for critical fonts

### 4. Layout & Responsive (HIGH)
- **viewport-meta** - width=device-width initial-scale=1
- **readable-font-size** - Minimum 16px body text on mobile
- **horizontal-scroll** - Ensure content fits viewport width
- **z-index-management** - Define z-index scale (10, 20, 30, 50)
- **spacing-system** - Use 4px base unit grid for consistent spacing
- **safe-area-awareness** - Avoid content overlap with notches/home indicators
- **min-w-0-flex** - Use min-w-0 on flex children to permit text truncation
- **empty-handling** - Don't render broken UI for empty data; show guidance

### 5. Typography & Color (MEDIUM)
- **line-height** - Use 1.5-1.75 for body text
- **line-length** - Limit to 65-75 characters per line
- **font-pairing** - Match heading/body font personalities per `fantasy-brand-identity` (Cinzel/Trajan/Garamond Display or Heavy Serif for headlines / Noto Sans or Inter for body)
- **ellipsis-char** - Use … (U+2026) instead of ...
- **curly-quotes** - Use “ ” / ‘ ’ instead of straight quotes
- **tabular-nums** - Use font-variant-numeric: tabular-nums for numeric comparisons
- **text-wrap** - Use text-wrap: balance or text-pretty on headings

### 6. Animation (MEDIUM)
- **duration-timing** - Use 150-300ms for micro-interactions
- **transform-performance** - Use transform/opacity, not width/height
- **loading-states** - Skeleton screens or spinners

### 7. Style Selection (MEDIUM)
- **style-match** - Match style to product type
- **consistency** - Use same style across all pages
- **no-emoji-icons** - Use SVG icons, not emojis

### 8. Forms & Feedback (MEDIUM)
- **input-labels** - Visible label per input (not placeholder-only)
- **error-placement** - Show error below the related field
- **submit-feedback** - Loading then success/error state on submit
- **required-indicators** - Mark required fields (e.g. asterisk)
- **empty-states** - Helpful message and action when no content
- **toast-dismiss** - Auto-dismiss toasts in 3-5s
- **confirmation-dialogs** - Confirm before destructive actions
- **input-helper-text** - Provide persistent helper text below complex inputs
- **disabled-states** - Use reduced opacity (0.38–0.5) + cursor change
- **progressive-disclosure** - Reveal complex options progressively
- **inline-validation** - Validate on blur; show error after finish
- **input-type-keyboard** - Use semantic input types (email, tel, number)
- **password-toggle** - Provide show/hide toggle for password fields
- **autofill-support** - Use autocomplete attributes for system autofill
- **undo-support** - Allow undo for destructive or bulk actions
- **error-clarity** - Error messages must state cause + how to fix
- **field-grouping** - Group related fields logically (fieldset/visual)
- **focus-management** - After submit error, auto-focus first invalid field
- **spellcheck-off** - Disable spellcheck on technical fields (codes, emails)
- **dead-zones-none** - Labels must share hit target with controls
- **paste-allowed** - Never block paste (avoid onPaste prevention)

### 9. Navigation Patterns (HIGH)
- **bottom-nav-limit** - Bottom navigation max 5 items; use labels + icons
- **drawer-usage** - Use drawer/sidebar for secondary navigation
- **back-behavior** - Predictable and consistent; preserve scroll/state
- **deep-linking** - All key screens reachable via URL/deep link
- **nav-label-icon** - Both icon and text label for better discoverability
- **nav-state-active** - Current location must be visually highlighted
- **nav-hierarchy** - Primary nav vs secondary nav clearly separated
- **modal-escape** - Clear close affordance; swipe-down on mobile
- **search-accessible** - Easily reachable; provide recent/suggested
- **state-preservation** - Back restores scroll position and filters
- **gesture-nav-support** - Support system gesture nav without conflict
- **navigation-consistency** - Placement stays same across all pages
- **modal-vs-navigation** - Modals not for primary navigation flows
- **persistent-nav** - Core nav reachable from deep pages
- **url-state-sync** - Sync state (filters, tabs) to query params; URL reflects UI
- **native-links** - Support Cmd/Ctrl+click (middle-click) via standard <a> tags

### 10. Charts & Data (LOW)
- **chart-type** - Match chart type to data type (trend → line, comparison → bar)
- **color-guidance** - Use accessible color palettes; avoid red/green only
- **data-table** - Provide table alternative for accessibility
- **pattern-texture** - Supplement color with patterns or shapes
- **legend-visible** - Always show legend near the chart
- **tooltip-on-interact** - Provide exact values on hover/tap
- **axis-labels** - Label axes with units and readable scale
- **responsive-chart** - Charts must reflow or simplify on small screens
- **empty-data-state** - Meaningful guidance when no data exists
- **loading-chart** - Use skeleton/shimmer during data loads
- **animation-optional** - Respect prefers-reduced-motion
- **direct-labeling** - Label values directly for small datasets
- **sortable-table** - Data tables must support accessible sorting

## How to Use
Search specific domains using the CLI tool below.

### Prerequisites
Check if Python is installed:

```bash
python3 --version || python --version
```

If Python is not installed, install it based on user's OS:

**macOS:**
```bash
brew install python3
```

**Ubuntu/Debian:**
```bash
sudo apt update && sudo apt install python3
```

**Windows:**
```bash
winget install Python.Python.3.12
```

### How to Use This Skill
When user requests UI/UX work (design, build, create, implement, review, fix, improve), follow this workflow:

#### Step 1: Analyze User Requirements
Extract key information from user request:
- **Product type:** SaaS, e-commerce, portfolio, dashboard, landing page, etc.
- **Style keywords:** minimal, playful, professional, elegant, dark mode, etc.
- **Industry:** healthcare, fintech, gaming, education, etc.
- **Stack:** React, Vue, Next.js, or default to html-tailwind

#### Step 2: Generate Design System (REQUIRED)
Always start with --design-system to get comprehensive recommendations with reasoning:

```bash
python3 skills/ui-ux-pro-max/scripts/search.py "<product_type> <industry> <keywords>" --design-system [-p "Project Name"]
```

This command:
- Searches 5 domains in parallel (product, style, color, landing, typography)
- Applies reasoning rules from ui-reasoning.csv to select best matches
- Returns complete design system: pattern, style, colors, typography, effects
- Includes anti-patterns to avoid

**Example:**
```bash
python3 skills/ui-ux-pro-max/scripts/search.py "beauty spa wellness service" --design-system -p "Serenity Spa"
```

#### Step 2b: Persist Design System (Master + Overrides Pattern)
To save the design system for hierarchical retrieval across sessions, add --persist:

```bash
python3 skills/ui-ux-pro-max/scripts/search.py "<query>" --design-system --persist -p "Project Name"
```

This creates:
- `design-system/MASTER.md` — Global Source of Truth with all design rules
- `design-system/pages/` — Folder for page-specific overrides

With page-specific override:
```bash
python3 skills/ui-ux-pro-max/scripts/search.py "<query>" --design-system --persist -p "Project Name" --page "dashboard"
```

This also creates:
- `design-system/pages/dashboard.md` — Page-specific deviations from Master

**How hierarchical retrieval works:**
- When building a specific page (e.g., "Checkout"), first check `design-system/pages/checkout.md`
- If the page file exists, its rules override the Master file
- If not, use `design-system/MASTER.md` exclusively

**Context-aware retrieval prompt:**
> I am building the [Page Name] page. Please read design-system/MASTER.md.
> Also check if design-system/pages/[page-name].md exists.
> If the page file exists, prioritize its rules.
> If not, use the Master rules exclusively.
> Now, generate the code...

#### Step 3: Supplement with Detailed Searches (as needed)
After getting the design system, use domain searches to get additional details:

```bash
python3 skills/ui-ux-pro-max/scripts/search.py "<keyword>" --domain <domain> [-n <max_results>]
```

**When to use detailed searches:**

| Need | Domain | Example |
| :--- | :--- | :--- |
| More style options | style | `--domain style "glassmorphism dark"` |
| Chart recommendations | chart | `--domain chart "real-time dashboard"` |
| UX best practices | ux | `--domain ux "animation accessibility"` |
| Alternative fonts | typography | `--domain typography "elegant luxury"` |
| Landing structure | landing | `--domain landing "hero social-proof"` |

#### Step 4: Stack Guidelines (Default: html-tailwind)
Get implementation-specific best practices. If user doesn't specify a stack, default to html-tailwind.

```bash
python3 skills/ui-ux-pro-max/scripts/search.py "<keyword>" --stack html-tailwind
```

**Available stacks:** html-tailwind, react, nextjs, vue, svelte, swiftui, react-native, flutter, shadcn, jetpack-compose

## Search Reference

### Available Domains
| Domain | Use For | Example Keywords |
| :--- | :--- | :--- |
| **product** | Product type recommendations | SaaS, e-commerce, portfolio, healthcare, beauty, service |
| **style** | UI styles, colors, effects | glassmorphism, minimalism, dark mode, brutalism |
| **typography** | Font pairings, Google Fonts | elegant, playful, professional, modern |
| **color** | Color palettes by product type | saas, ecommerce, healthcare, beauty, fintech, service |
| **landing** | Page structure, CTA strategies | hero, hero-centric, testimonial, pricing, social-proof |
| **chart** | Chart types, library recommendations | trend, comparison, timeline, funnel, pie |
| **ux** | Best practices, anti-patterns | animation, accessibility, z-index, loading |
| **react** | React/Next.js performance | waterfall, bundle, suspense, memo, rerender, cache |
| **web** | Web interface guidelines | aria, focus, keyboard, semantic, virtualize |
| **prompt** | AI prompts, CSS keywords | (style name) |

### Available Stacks
| Stack | Focus |
| :--- | :--- |
| **html-tailwind** | Tailwind utilities, responsive, a11y (DEFAULT) |
| **react** | State, hooks, performance, patterns |
| **nextjs** | SSR, routing, images, API routes |
| **vue** | Composition API, Pinia, Vue Router |
| **svelte** | Runes, stores, SvelteKit |
| **swiftui** | Views, State, Navigation, Animation |
| **react-native** | Components, Navigation, Lists |
| **flutter** | Widgets, State, Layout, Theming |
| **shadcn** | shadcn/ui components, theming, forms, patterns |
| **jetpack-compose** | Composables, Modifiers, State Hoisting, Recomposition |

## Example Workflow
**User request:** "Làm landing page cho dịch vụ chăm sóc da chuyên nghiệp"

**Step 1: Analyze Requirements**
- **Product type:** Beauty/Spa service
- **Style keywords:** elegant, professional, soft
- **Industry:** Beauty/Wellness
- **Stack:** html-tailwind (default)

**Step 2: Generate Design System (REQUIRED)**
```bash
python3 skills/ui-ux-pro-max/scripts/search.py "beauty spa wellness service elegant" --design-system -p "Serenity Spa"
```
Output: Complete design system with pattern, style, colors, typography, effects, and anti-patterns.

**Step 3: Supplement with Detailed Searches (as needed)**
```bash
# Get UX guidelines for animation and accessibility
python3 skills/ui-ux-pro-max/scripts/search.py "animation accessibility" --domain ux

# Get alternative typography options if needed
python3 skills/ui-ux-pro-max/scripts/search.py "elegant luxury serif" --domain typography
```

**Step 4: Stack Guidelines**
```bash
python3 skills/ui-ux-pro-max/scripts/search.py "layout responsive form" --stack html-tailwind
```
Then: Synthesize design system + detailed searches and implement the design.

## Output Formats
The --design-system flag supports two output formats:

```bash
# ASCII box (default) - best for terminal display
python3 skills/ui-ux-pro-max/scripts/search.py "fintech crypto" --design-system

# Markdown - best for documentation
python3 skills/ui-ux-pro-max/scripts/search.py "fintech crypto" --design-system -f markdown
```

## Tips for Better Results
- **Be specific with keywords** - "healthcare SaaS dashboard" > "app"
- **Search multiple times** - Different keywords reveal different insights
- **Combine domains** - Style + Typography + Color = Complete design system
- **Always check UX** - Search "animation", "z-index", "accessibility" for common issues
- **Use stack flag** - Get implementation-specific best practices
- **Iterate** - If first search doesn't match, try different keywords

## Common Rules for Professional UI
These are frequently overlooked issues that make UI look unprofessional:

### Icons & Visual Elements
| Rule | Do | Don't |
| :--- | :--- | :--- |
| **No emoji icons** | Use SVG icons (Lucide React) | Use emojis like 🎨 🚀 ⚙️ as UI icons |
| **Stable hover states** | Use color/opacity transitions on hover | Use scale transforms that shift layout |
| **Correct brand logos** | Use official brand assets per `fantasy-brand-identity` (metallic claw sigil on dark backgrounds) | Guess or use incorrect logo paths |
| **Consistent icon sizing** | Use fixed viewBox (24x24) with w-6 h-6 | Mix different icon sizes randomly |

### Interaction & Cursor
| Rule | Do | Don't |
| :--- | :--- | :--- |
| **Cursor pointer** | Add cursor-pointer to all clickable/hoverable cards | Leave default cursor on interactive elements |
| **Hover feedback** | Provide visual feedback (color, shadow, border) | No indication element is interactive |
| **Smooth transitions** | Use transition-colors duration-200 | Use transition: all (performance killer) |
| **Pasting allowed** | Allow user to paste into any field | Use onPaste + preventDefault (blocks managers) |
| **Keyboard zoom** | Allow user scaling on mobile | Set user-scalable=no or maximum-scale=1 |

### Brand Mode & Dark Contrast Guardrails
| Rule | Do | Don't |
| :--- | :--- | :--- |
| **Brand theme guardrail** | Maintain charcoal/smoky black backgrounds per `fantasy-brand-identity` | Construct bright/clean light-mode themes |
| **Text contrast** | Use dark overlays behind Warm Ivory (#F4EFE4) / Soft Grey (#C9CED0) | Place floating text directly over busy art without overlay |
| **Muted text** | Use Stone Grey (#8D9395) with minimum 4.5:1 contrast | Use low-contrast text on detailed backgrounds |
| **Border visibility** | Use Antique Gold (#E1B77E) or Aged Bronze (#C09472) borders | Use invisible or off-brand gray borders |

### Layout & Spacing
| Rule | Do | Don't |
| :--- | :--- | :--- |
| **Floating navbar** | Add top-4 left-4 right-4 spacing | Stick navbar to top-0 left-0 right-0 |
| **Content padding** | Account for fixed navbar height | Let content hide behind fixed elements |
| **Consistent max-width** | Use same max-w-6xl or max-w-7xl | Mix different container widths |
| **Real links** | Use <a> tags for navigation | Use <div>/<span> with onClick (breaks middle-click) |
| **Focus indicators** | Use focus-visible:ring or equivalent | Use outline-none without a replacement |

## Pre-Delivery Checklist
Before delivering UI code, verify these items:

### Visual Quality
- [ ] No emojis used as icons (use SVG instead)
- [ ] All icons come from a consistent icon family and style
- [ ] Official brand assets are used with correct proportions and clear space
- [ ] Pressed-state visuals do not shift layout bounds or cause jitter
- [ ] Semantic theme tokens are used consistently (no ad-hoc hardcoded colors)

### Interaction
- [ ] All tappable elements provide clear pressed feedback (ripple/opacity/elevation)
- [ ] Touch targets meet minimum size (>=44x44pt iOS, >=48x48dp Android)
- [ ] Micro-interaction timing stays in the 150-300ms range with native easing
- [ ] Disabled states are visually clear and non-interactive
- [ ] Screen reader focus order matches visual order; labels are descriptive
- [ ] Gesture regions avoid nested/conflicting interactions

### Light/Dark Mode
- [ ] Primary text contrast >=4.5:1 in both light and dark mode
- [ ] Secondary text contrast >=3:1 in both light and dark mode
- [ ] Dividers/borders and interaction states are distinguishable in both modes
- [ ] Modal scrim opacity preserves foreground legibility (40-60% black)
- [ ] Both themes are tested before delivery

### Layout
- [ ] Safe areas are respected for headers, tab bars, and bottom CTAs
- [ ] Scroll content is not hidden behind fixed/sticky bars
- [ ] Verified on small phone, large phone, and tablet (portrait + landscape)
- [ ] Horizontal insets/gutters adapt correctly by device size and orientation
- [ ] 4px base spacing rhythm (margin unit Y = logotype height) is maintained across all levels
- [ ] Long-form text measure remains readable (no edge-to-edge paragraphs)

### Accessibility
- [ ] All meaningful images/icons have accessibility labels
- [ ] Form fields have labels, hints, and clear error messages
- [ ] Color is not the only indicator
- [ ] Reduced motion and dynamic text size are supported
- [ ] Accessibility traits/roles/states are announced correctly
