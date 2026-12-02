# Recomposition & Modifier Reference Patterns

## 1. Parameter Signature Order

Follow this exact parameter order on every `@Composable` function:

1. Required data parameters (`state`, `title`, `value`)
2. Required event callbacks (`onValueChange`, `onClick`)
3. `modifier: Modifier = Modifier` (first optional parameter)
4. Optional configuration parameters with defaults (`enabled: Boolean = true`)
5. Trailing `@Composable` slot lambda (`content: @Composable () -> Unit`)

```kotlin
// DO
@Composable
fun OrnamentalSectionFrame(
    title: String,
    onResetClick: () -> Unit,
    modifier: Modifier = Modifier,
    isHighlighted: Boolean = false,
    content: @Composable ColumnScope.() -> Unit
) {
    Column(modifier = modifier.background(Color.Black)) {
        // Header + content()
    }
}
```

## 2. Preventing Recomposition in Counter Steppers

```kotlin
// DON'T: Passing raw MutableState or recalculating inside composition
@Composable
fun HitPointsBoxBad(viewModel: SheetViewModel) {
    val hp = viewModel.sheetState.value.currentHp // Leaks ViewModel, unstable read
}

// DO: Hoist state and use derivedStateOf for threshold badges
@Composable
fun HitPointsBoxGood(
    currentHp: Int,
    maxHp: Int,
    tempHp: Int,
    onApplyDelta: (Int) -> Unit,
    modifier: Modifier = Modifier
) {
    val isBloodied by remember(currentHp, maxHp) {
        derivedStateOf { maxHp > 0 && currentHp <= maxHp / 2 }
    }
    // Render counter and Bloodied badge
}
```
