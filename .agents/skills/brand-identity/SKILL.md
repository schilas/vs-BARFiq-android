---
name: brand-identity
description: Enforces AURA's brand identity, color palette, Space Grotesk and Inter typography, and UI/UX guidelines across generated interfaces, tokens, and copy.
---

# Skill: AURA Brand Identity

## Description
An agentic skill that enforces **AURA**'s visual, verbal, and UI guidelines (**Minimal. Tech-Driven. Natural.**).

## Core Brand Summary
- **Brand Concept:** Minimal. Tech-Driven. Natural.
- **Primary Colors:**
  - **Phthalo Green (`#0A5E4E`):** Main brand color, app headers, primary navigation, and large brand moments.
  - **Champagne Gold (`#D8C08A`):** Primary Call-to-Action (CTA), active states, icons, and interactive elements.
- **Supporting UI Colors:**
  - **Forest Depth (`#093B33`):** Secondary background for dark mode, subtle gradients, and supporting sections.
  - **Sand (`#F0EDE4`):** Light UI background, cards, and negative space (warm alternative to stark white).
  - **Onyx (`#071B1E`):** Primary typography on light backgrounds and deepest dark for shadows or footer backgrounds.
- **Typography:**
  - **Headings & Display:** `Space Grotesk` (hero sections, onboarding titles, data visualization labels, primary numbers/stats).
  - **Body & UI Text:** `Inter` (buttons, menus, data tables, and all body text).

## Instructions
1. **Tone of Voice:** Always write using the guidelines in `resources/voice-tone.md`.
2. **Visual Identity & Glyphs:** Apply color, typography, and iconography rules from `resources/visual-identity.md` and `resources/glyph-logic.md`.
3. **UI/UX & Tokens:** When generating code or layouts, strictly use `resources/design-tokens.json` and follow `resources/ux-guidelines.md`.
4. **Strategy:** Ground all outputs in `resources/brand-strategy.md`.

## Constraints
- Do not use unauthorized colors, fonts, or tones outside AURA's defined system.
- Prefer **Sand (`#F0EDE4`)** over stark white (`#FFFFFF`) for light surfaces and cards.
- Use **Onyx (`#071B1E`)** text on **Champagne Gold (`#D8C08A`)** primary CTA buttons and **Sand (`#F0EDE4`)** cards.
- Do not hallucinate brand assets or unverified measurements outside the defined resources.