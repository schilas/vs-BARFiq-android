# Foldable & Tablet Posture Compose Recipes

## 1. Posture & Orientation Classifier

```kotlin
@Immutable
sealed interface WorkspacePosture {
    data object CompactPortrait : WorkspacePosture
    data object CompactLandscape : WorkspacePosture
    data class FoldablePortrait(val hingeBoundsDp: DpRect?) : WorkspacePosture
    data class FoldableLandscape(val hingeBoundsDp: DpRect?) : WorkspacePosture
    data object TabletPortrait : WorkspacePosture
    data object TabletLandscape : WorkspacePosture
}

@Composable
fun rememberWorkspacePosture(
    windowSizeClass: WindowSizeClass,
    foldingFeature: FoldingFeature?
): WorkspacePosture {
    val configuration = LocalConfiguration.current
    val density = LocalDensity.current
    val isPortrait = configuration.screenHeightDp >= configuration.screenWidthDp
    val widthDp = configuration.screenWidthDp

    return remember(windowSizeClass, foldingFeature, isPortrait, widthDp) {
        val hingeRect = foldingFeature?.bounds?.let { rect ->
            with(density) {
                DpRect(rect.left.toDp(), rect.top.toDp(), rect.right.toDp(), rect.bottom.toDp())
            }
        }
        when {
            widthDp >= 840 && isPortrait -> WorkspacePosture.TabletPortrait
            widthDp >= 1000 && !isPortrait -> WorkspacePosture.TabletLandscape
            foldingFeature != null || widthDp >= 600 -> {
                if (isPortrait) WorkspacePosture.FoldablePortrait(hingeRect)
                else WorkspacePosture.FoldableLandscape(hingeRect)
            }
            isPortrait -> WorkspacePosture.CompactPortrait
            else -> WorkspacePosture.CompactLandscape
        }
    }
}
```

## 2. Hoisting Per-Pane Scroll States Across Orientation Changes

```kotlin
@Composable
fun AdaptiveCharacterWorkspace(uiState: SheetUiState.Success) {
    // Hoist scroll states above the posture branch so rotating or unfolding preserves scroll offsets
    val paneScrollStates = SheetPaneType.entries.associateWith { pane ->
        rememberSaveable(pane.name, saver = ScrollState.Saver) { ScrollState(0) }
    }
    // Render posture-specific scaffold passing paneScrollStates[pane]
}
```
