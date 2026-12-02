---
name: jetpack-compose-rules
description: Enforces production Jetpack Compose rules for UI components, state hoisting, recomposition stability, modifier ordering, and high-resolution bitmap rendering. Make sure to use this skill whenever the user creates, edits, reviews, or optimizes Jetpack Compose `@Composable` functions, custom themes, modifiers, state flows, or image loading pipelines, even if they do not explicitly ask for linting or performance rules.
---

# Jetpack Compose Rules

Community-vetted Jetpack Compose rules (derived from `mrmans0n/compose-rules` and Slack/Google Compose standards) that eliminate unnecessary recompositions, prevent layout bugs, and keep complex interactive screens battery-efficient.

## When to use this skill

- Creating or refactoring any `@Composable` UI component, screen, or custom layout
- Designing dense interactive forms, counters, or multi-column sheets where keystrokes must not trigger full-screen redraws
- Passing `Modifier` parameters across component hierarchies
- Rendering uncompressed or high-resolution images on high-DPI AMOLED displays

## Workflow

1. Audit the data models passed into `@Composable` functions and annotate state holders with `@Immutable` or `@Stable`.
2. Hoist state out of leaf composables and expose stateless value + lambda pairs.
3. Apply strict `Modifier` parameter defaults and ordering rules on every public composable.
4. Wrap frequent or derived calculations inside `remember { derivedStateOf { ... } }` and collect flows using `collectAsStateWithLifecycle()`.
5. Verify zero unstable collection parameters (`List`, `Map`, `Set`) appear in composable signatures without immutable wrappers.

## Instructions

### 1. State Stability and Recomposition Control

The Compose compiler skips recomposing a function only when all of its parameters are stable. Passing standard Kotlin interfaces like `List<T>` or mutable data classes causes Compose to mark the composable as non-skippable, redrawing the entire UI tree on every frame or keystroke and draining battery.

- Annotate all UI state data classes with `@Immutable` (if all properties are `val` and deeply immutable) or `@Stable` (if mutable state is tracked via Compose `State<T>`).
- Use `kotlinx.collections.immutable.ImmutableList<T>` (or wrap lists in an `@Immutable` data class) instead of raw `List<T>` in composable parameter signatures.
- Use `remember { derivedStateOf { ... } }` whenever a UI value is calculated from rapidly changing state (such as scroll offsets, weight sums, or ability score modifiers) so downstream composables only recompose when the derived result actually changes.

```kotlin
// DO: Mark state holders @Immutable and pass stateless lambdas
@Immutable
data class AbilityCardState(
    val label: String,
    val score: Int,
    val formattedModifier: String,
    val isOverridden: Boolean
)

@Composable
fun AbilityScoreCard(
    state: AbilityCardState,
    onScoreChange: (Int) -> Unit,
    modifier: Modifier = Modifier
) {
    // Only recomposes when AbilityCardState fields actually change
}
```

### 2. Modifier Parameter Rules

Improper `Modifier` handling breaks parent layout constraints, clips touch targets, or duplicates padding across child nodes.

- Every public `@Composable` that emits UI layout must accept `modifier: Modifier = Modifier` as its first optional parameter (immediately after required parameters and before trailing content lambdas).
- Apply the incoming `modifier` only once, directly to the root layout node inside the composable. Never reuse the same `modifier` parameter on nested children.
- Order modifier chains intentionally because sequence changes behavior: apply layout/size (`fillMaxWidth`, `size`) before `padding`, `background`/`border` before inner content `padding`, and `clickable` after `clip` so touch ripples respect rounded or ornamental bounds.

### 3. State Hoisting and Lambda Ordering

Keeping composables stateless makes them reusable across phone, foldable, and tablet panes and allows `@Preview` rendering without ViewModels.

- Do not pass `ViewModel` instances down into reusable or leaf composables. Collect state at the screen-level route composable using `collectAsStateWithLifecycle()` so collection stops automatically when the display turns off or the app goes to the background.
- Place the primary content lambda (`content: @Composable () -> Unit`) as the final parameter so callers can use trailing lambda syntax.

### 4. High-Resolution Image and OLED Rendering

On AMOLED displays, rendering non-black backgrounds or downsampled bitmaps wastes power and degrades visual fidelity.

- Use pure `#000000` (`Color.Black`) for root surface backgrounds on OLED themes so inactive pixels turn off completely.
- When rendering high-detail portraits or artwork that must not be compressed, configure Coil with `Size.ORIGINAL` and `Precision.EXACT`, and disable Android density scaling (`BitmapFactory.Options.inScaled = false`). Use subsampled tiled rendering or hardware bitmaps (`Bitmap.Config.HARDWARE`) for zoomable views to avoid `OutOfMemoryError` crashes on large files.

## Gotchas

- **Creating objects inside composition**: Never instantiate `CoroutineScope`, `ScrollState`, or custom formatting objects directly inside a `@Composable` body without `remember`. Doing so allocates a new instance on every recomposition frame.
- **Side effects in composition**: Never trigger navigation, database writes, or snackbars directly inside a composable body. Always use `LaunchedEffect`, `SideEffect`, or event callback lambdas.
- **Missing keys in `LazyColumn` / `LazyRow`**: Always provide a stable `key = { item -> item.id }` in lazy lists so Compose reorders existing nodes instead of destroying and recreating every row when items change.
