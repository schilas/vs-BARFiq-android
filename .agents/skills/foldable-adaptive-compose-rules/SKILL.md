---
name: foldable-adaptive-compose-rules
description: Builds responsive, hinge-aware, and orientation-adaptive Jetpack Compose layouts for standard phones, foldables (Samsung Galaxy Z Fold cover and inner displays), and large tablets (Samsung Galaxy Tab Ultra) in both Portrait and Landscape modes. Make sure to use this skill whenever implementing scaffolds, multi-pane layouts, screen rotation handling, window size classes, or foldable posture support.
---

# Foldable Adaptive Compose Rules

Engineering rules for building adaptive multi-pane Jetpack Compose workspaces that scale seamlessly across compact phones, foldable devices (Samsung Galaxy Z Fold 7), and ultra-wide tablets (Samsung Galaxy Tab S11 Ultra) in both Portrait and Landscape orientations.

## When to use this skill

- Designing app-level navigation scaffolds, split-pane workspaces, or dockable multi-pane views
- Supporting foldable devices with physical hinges (`FoldingFeature`) in unfolded flat or half-opened tabletop/book postures
- Supporting large tablets and foldables in both **Portrait** and **Landscape** orientations without losing scroll position or input state
- Configuring `AndroidManifest.xml` and Activity window properties for multi-window and foldable continuity

## Workflow

1. Enable `android:resizeableActivity="true"` and full sensor orientation in `AndroidManifest.xml` so the app never forces letterboxed orientation locks on foldables or tablets.
2. Read both `WindowWidthSizeClass` and `WindowHeightSizeClass` alongside `FoldingFeature` from `WindowInfoTracker` at the root workspace composable.
3. Route the UI layout based on the combined device posture and orientation (Compact single-pane, Foldable Portrait Full-Page or Top/Bottom split, Foldable Landscape Left/Right hinge split, Tablet Portrait Bento/Stack, or Tablet Landscape 2-to-4 pane dock).
4. Persist all active pane selections, scroll states, and text edit buffers inside `rememberSaveable` so unfolding or rotating the device never resets user state.

## Instructions

### 1. Inspect Both Width and Height Window Size Classes plus Hinge Bounds

Relying only on `WindowWidthSizeClass` breaks portrait layouts on large foldables and tablets. For example, an unfolded Galaxy Z Fold 7 in portrait has a `Medium` or `Expanded` width and `Expanded` height, while a Galaxy Tab S11 Ultra in portrait has an `Expanded` width (`> 840dp`) and a very tall `Expanded` height (`> 900dp`).

- Evaluate both `windowSizeClass.windowWidthSizeClass` and `windowSizeClass.windowHeightSizeClass` together with `isPortrait = configuration.screenHeightDp >= configuration.screenWidthDp`.
- Extract `FoldingFeature` from `WindowInfoTracker.getOrCreate(context).windowLayoutInfo(activity)` to detect physical hinge bounds (`foldingFeature.bounds`), orientation (`FoldingFeature.Orientation.VERTICAL` vs `HORIZONTAL`), and state (`FLAT` vs `HALF_OPENED`).
- When `foldingFeature.isSeparating` is `true` or when displaying a dual-pane split on an unfolded foldable, align the split gutter directly with `foldingFeature.bounds` so text fields and interactive counters never straddle the crease.

### 2. Device & Orientation Workspace Matrix

Implement these explicit layout modes so every screen and orientation feels purpose-built:

- **Compact Width (Phone / Z Fold Cover Display in Portrait)**: Render a pinned top quick-status HUD (HP, Temp HP, AC, Initiative) with swipeable single-pane tabs and a bottom `NavigationBar`.
- **Compact Height (Phone / Z Fold Cover Display in Landscape)**: Switch from a bottom bar to a side `NavigationRail` and use a 2-column combat layout so vertical space is never crushed by top/bottom chrome.
- **Unfolded Foldable in Portrait (Z Fold 7 Main Display Portrait)**: Support two user-selectable portrait workspace modes:
  1. **Full-Page Sheet Mode**: Renders one complete 3-column character sheet page matching vertical print geometry.
  2. **Top/Bottom Split Mode**: Stacks two panes vertically (respecting `FoldingFeature.Orientation.HORIZONTAL` in tabletop posture).
- **Unfolded Foldable in Landscape (Z Fold 7 Main Display Landscape)**: Render a Left/Right dual-pane workspace divided along the vertical hinge (`FoldingFeature.Orientation.VERTICAL`), allowing the user to pin any two panes side by side.
- **Large Tablet in Portrait (Tab S11 Ultra Portrait)**: Support three portrait workspace modes:
  1. **Native Full-Page Mode**: Renders a complete sheet page at 1:1 proportions with zero scrolling.
  2. **Vertical Dual-Stack Mode**: Stacks two full-width panes top and bottom.
  3. **Portrait Bento Grid**: Docks the uncompressed Character Portrait and Bio across the top half with Core Combat and Spellcasting split side by side across the bottom half.
- **Large Tablet in Landscape (Tab S11 Ultra Landscape)**: Unlock a 2-pane, 3-pane, or 4-pane widescreen workspace where all 4 character sheet pages can be docked simultaneously.

### 3. State Continuity Across Fold, Unfold, and Rotation

Unfolding a Galaxy Z Fold 7 or rotating a Tab S11 Ultra triggers an Android configuration change (`screenSize`, `smallestScreenSize`, `orientation`) that recreates the Activity and Composable tree.

- Store active pane assignments separately for portrait and landscape (`layoutPreferences.portraitPanes` and `layoutPreferences.landscapePanes`) so rotating the device switches cleanly to the user's preferred layout for that orientation.
- Wrap all transient UI state (scroll states, expanded accordions, active stepper popovers, and text field buffers) in `rememberSaveable` (with custom `Saver` where needed) so nothing is lost during rotation or folding.

## Gotchas

- **Locking `android:screenOrientation="portrait"` or `"landscape"` in `AndroidManifest.xml`**: Hardcoding orientation in the manifest causes Android 14/15/16 on Galaxy Fold and Tab devices to letterbox the app and breaks multi-window mode. Always omit fixed orientation locks and handle both orientations in Compose.
- **Hardcoding pixel or fixed `dp` pane widths**: Never hardcode `Modifier.width(400.dp)` for split panes. Use `Modifier.weight(1f)` or exact hinge bound coordinates converted via `LocalDensity.current` so panes adapt to split-screen multitasking and different aspect ratios.
- **Losing scroll position when switching between 1-pane and 2-pane layouts**: Hoist `LazyListState` and `ScrollState` per pane (e.g., `combatPaneScrollState`, `spellsPaneScrollState`) above the adaptive scaffold branch so the scroll position survives when a pane moves from a tab into a split dock.
