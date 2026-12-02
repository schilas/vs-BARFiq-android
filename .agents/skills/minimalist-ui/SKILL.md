---
name: minimalist-ui
description: Clean editorial-style interfaces. Warm monochrome palette, typographic contrast, flat bento grids, muted pastels. No gradients, no heavy shadows.
---
Brand precedence: `fantasy-brand-identity` overrides any conflicting guidance below.

# Protocol: Premium Utilitarian Minimalism UI Architect

## 0. Precedence & Multi-Tier Coordination (Tier 2 Aesthetic Archetype)
- **Brand Authority (Tier 0):** Whenever `fantasy-brand-identity` defines design tokens (colors, typography, spacing, logos), those brand tokens **override** any archetype defaults here.
- **Archetype Scope (Mutually Exclusive):** Activate this archetype when building **Utilitarian Minimalist, Editorial, or Notion/Linear Document-Style** interfaces. Do not blend with exaggerated squircle agency builds (`rounded-[2rem]`) or military terminal brutalism.

## 1. Protocol Overview
Name: Premium Utilitarian Minimalism & Editorial UI
Description: An advanced frontend engineering directive for generating highly refined, ultra-minimalist, "document-style" web interfaces. This protocol strictly enforces a high-contrast warm monochrome palette, bespoke typographic hierarchies, meticulous structural macro-whitespace, bento-grid layouts, and an ultra-flat component architecture with deliberate muted pastel accents.

## 2. Aesthetic Constraints (Minimalist Directive)
- **Font Selection:** Defer to `fantasy-brand-identity` (Cinzel, Trajan, Garamond Display, Heavy Serif for headings; Noto Sans, Inter for body).
- **Icons:** Use clean, medium/thicker-stroke vector primitives (Phosphor Bold/Fill or Radix UI Icons).
- **Shadows:** Zero or ultra-diffuse low opacity (< 0.05). Cards lift with `0 2px 8px rgba(0,0,0,0.04)`.
- **Gradients & Glass:** No neon gradients or heavy 3D glassmorphism (beyond subtle navbar blurs).
- **Corner Radii:** Crisp rectangular buttons (`4px` to `6px`) and crisp cards (`8px` to `12px`). Avoid large pill containers.
- **Copywriting:** Plain, specific language. Avoid AI clichés ("Elevate", "Seamless", "Unleash", "Next-Gen").

## 3. Typographic Architecture
- **Primary Sans-Serif (Body, UI):** `font-family: 'Noto Sans', 'Inter', sans-serif` per `fantasy-brand-identity`.
- **Editorial Serif (Hero Headings & Quotes):** `font-family: 'Cinzel', 'Trajan', 'Garamond Display', serif` (game) or Heavy Serif (toolset).
- **Monospace (Code, Keystrokes, Metadata):** Monospace fallbacks for tabular/code elements.
- **Text Colors:** Primary Warm Ivory (`#F4EFE4`), Body Soft Grey (`#C9CED0`), and Muted Stone Grey (`#8D9395`).

## 4. Color Palette (Fantasy Brand Tokens)
- **Canvas / Background:** Near Black Charcoal `#0F151A` (toolset) or Smoky Black Brown `#0B0805` (game).
- **Primary Surface (Cards):** Dark Slate `#182026`.
- **Structural Borders / Dividers:** Aged Bronze `#C09472` or Antique Gold `#E1B77E`.
- **Accent Colors:**
  - Primary CTA: Signal Red `#E50909`
  - Ornament / Borders: Antique Gold `#E1B77E` and Aged Bronze `#C09472`
  - Fill Highlights: Warm Parchment `#F1E5CE`
  - Utility Panels: Mystic Teal `#5BA6A7`

## 5. Component Specifications
- **Bento Box Feature Grids:** Asymmetrical CSS Grid, cards with `border: 1px solid #C09472`, radius `8px` to `12px`, generous padding (`24px` to `40px`).
- **Primary Call-To-Action (Buttons):** Solid Signal Red `#E50909` fill with uppercase text (toolset) or Warm Parchment `#F1E5CE` with bronze outline (game), subtle radius (`4px`), no box-shadow. Active: `scale(0.98)`.
- **Tags & Status Badges:** Pill-shaped (`rounded-full`), small uppercase type (`text-xs`), pastel backgrounds.
- **Accordions (FAQ):** Clean line separation with `border-bottom: 1px solid #C09472`. Sharp `+`/`-` toggle icons.
- **Keystroke Micro-UIs:** `<kbd>` tags with `border: 1px solid #C09472`, radius `4px`, `background: #182026`.

## 6. Iconography & Imagery Directives
- **Photography:** Warm-toned, high quality, desaturated. Apply subtle warm grain overlay (`opacity: 0.04`).
- **Section Depth:** Soft radial light spots (`radial-gradient` warm tones at `opacity: 0.03`) or minimal line patterns so sections never feel empty.

## 7. Subtle Motion & Micro-Animations
- **Scroll Entry:** Fade-in gently (`translateY(12px)` + `opacity: 0` resolving over `600ms` with `cubic-bezier(0.16, 1, 0.3, 1)` via `IntersectionObserver`).
- **Hover & Active:** Cards lift with subtle shadow shift (`0 2px 8px rgba(0,0,0,0.04)`). Buttons respond with `scale(0.98)` on `:active`.
- **Staggered Reveals:** Cascade delay (`animation-delay: calc(var(--index) * 80ms)`).
- **Performance:** Animate exclusively via `transform` and `opacity`.

## 8. Execution Protocol
1. Establish macro-whitespace (`py-24` or `py-32`).
2. Constrain main typography width (`max-w-4xl` or `max-w-5xl`).
3. Apply typographic hierarchy and monochromatic color variables.
4. Ensure cards and dividers follow the `1px solid #C09472` standard.
5. Add scroll-entry animations to major content blocks.
