---
name: nowinandroid-architecture-rules
description: Enforces Google's official Now in Android (NiA) clean architecture, unidirectional data flow (UDF), sealed UI states, coroutine dispatcher injection, and deterministic domain logic. Make sure to use this skill whenever structuring Android modules, packages, ViewModels, domain calculators, use cases, or unit tests, even if the user does not explicitly mention Now in Android.
---

# Now in Android Architecture Rules

Google's official Android architecture blueprint (from `android/nowinandroid`) for scalable, testable, and reactive applications using Kotlin Coroutines, `StateFlow`, and strict layer separation.

## When to use this skill

- Setting up package or module structure for a new Android app
- Designing `ViewModel` classes, `UiState` sealed interfaces, and user intent handlers
- Implementing complex domain rules (such as SRD 5.2.1 math calculations, encumbrance sums, or rest resets) that must be unit-tested without Android framework dependencies
- Writing unit tests for ViewModels, domain engines, and repositories

## Workflow

1. Separate code into three strict layers: **UI Layer** (Compose screens, ViewModels, `UiState`), **Domain Layer** (pure Kotlin calculators, rule engines, models), and **Data Layer** (repositories, Room DAOs, Supabase data sources).
2. Model every screen's state as a single `@Immutable` sealed interface (`Loading`, `Success`, `Error`) exposed as a `StateFlow` via `stateIn`.
3. Keep the Domain Layer 100% pure Kotlin (zero `android.*` imports) so all math and state transition rules run in fast JVM unit tests.
4. Inject `CoroutineDispatcher` instances (`@IoDispatcher`, `@DefaultDispatcher`) rather than hardcoding `Dispatchers.IO` so tests can substitute `StandardTestDispatcher` or `UnconfinedTestDispatcher`.
5. Verify domain and ViewModel behavior with deterministic JUnit tests before wiring complex UI panes.

## Instructions

### 1. Strict Three-Layer Separation

Mixing database queries, rulebook math, and UI formatting inside a single ViewModel or Composable makes code fragile and impossible to unit test cleanly.

- **Data Layer (`data/`)**: Owns data persistence (Room), remote network sync (Supabase), and data source coordination. Exposes clean Kotlin `Flow` streams to higher layers.
- **Domain Layer (`domain/`)**: Owns deterministic business logic, math formulas, validation bounds, and state transitions. Must contain zero `android.*` or Jetpack Compose imports.
- **UI Layer (`ui/`)**: Owns `ViewModel` state production and Jetpack Compose rendering. Transforms domain models into screen-ready `UiState` and forwards user actions to the Domain/Data layers.

### 2. Sealed `UiState` and `WhileSubscribed(5_000)`

Exposing multiple disconnected `MutableStateFlow` properties from a ViewModel causes inconsistent partial UI states during configuration changes.

- Combine upstream repository flows into a single `uiState: StateFlow<ScreenUiState>` per screen or workspace.
- Always convert cold flows to hot `StateFlow` in the ViewModel using `SharingStarted.WhileSubscribed(5_000)`. The 5-second stop timeout keeps the upstream Room flow alive across instant portrait/landscape rotations and foldable posture switches while stopping collection 5 seconds after the user leaves the app.

```kotlin
// DO: Single sealed UiState with WhileSubscribed(5_000)
@Immutable
sealed interface SheetUiState {
    data object Loading : SheetUiState
    data class Success(
        val character: CharacterDomainModel,
        val calculatedStats: CalculatedStatsModel,
        val activePanes: List<SheetPaneType>
    ) : SheetUiState
    data class Error(val message: String) : SheetUiState
}

class SheetViewModel(
    characterId: String,
    characterRepository: CharacterRepository,
    private val calculationEngine: SrdCalculationEngine
) : ViewModel() {

    val uiState: StateFlow<SheetUiState> = characterRepository
        .observeCharacter(characterId)
        .map { character ->
            if (character == null) {
                SheetUiState.Error("Character not found")
            } else {
                SheetUiState.Success(
                    character = character,
                    calculatedStats = calculationEngine.compute(character),
                    activePanes = character.layoutPreferences.defaultPanes
                )
            }
        }
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5_000),
            initialValue = SheetUiState.Loading
        )
}
```

### 3. Non-Destructive Calculation and Override Pattern

When an app provides automated math (such as D&D ability modifiers, skill bonuses, or spell save DCs) alongside manual user overrides, overwriting the raw value destroys reactive updates when base stats change.

- Represent overrideable fields in the Domain Layer with a dedicated wrapper (`OverridableField<T>`) containing `calculatedValue: T`, `isOverridden: Boolean`, and `customText: String?`.
- Expose a `displayValue: String` property that returns `customText` when `isOverridden == true`, and formats `calculatedValue` otherwise.

## Gotchas

- **Using `SharingStarted.Lazily` or `Eagerly` on UI flows**: `Lazily` and `Eagerly` never stop collecting from Room even when the app is minimized in the background, wasting battery. Always use `SharingStarted.WhileSubscribed(5_000)`.
- **Importing `android.util.Log` or `android.content.Context` in Domain classes**: Any Android framework dependency in `domain/` breaks standard JVM unit tests (`./gradlew testDebugUnitTest`) unless mocked. Keep `domain/` pure Kotlin.
- **Exposing `MutableStateFlow` publicly**: Always expose read-only `StateFlow<T>` (`val uiState: StateFlow<T> = _uiState.asStateFlow()`) so UI components cannot mutate state directly without going through ViewModel intent methods.
