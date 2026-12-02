# Now in Android Architecture Templates

## 1. Non-Destructive `OverridableField` Domain Pattern

```kotlin
@Serializable
data class OverridableField(
    val isOverridden: Boolean = false,
    val customOverrideText: String = ""
) {
    fun resolveDisplay(calculatedValue: Int, forceSign: Boolean = false): String {
        if (isOverridden && customOverrideText.isNotBlank()) {
            return customOverrideText
        }
        return if (forceSign && calculatedValue >= 0) "+$calculatedValue" else "$calculatedValue"
    }
}
```

## 2. Pure-Kotlin Domain Calculator (Zero Android Imports)

```kotlin
class SrdCalculationEngine {
    fun abilityModifier(score: Int): Int {
        val clamped = score.coerceIn(1, 30)
        return kotlin.math.floor((clamped - 10) / 2.0).toInt()
    }

    fun proficiencyBonus(totalLevel: Int): Int {
        val clamped = totalLevel.coerceIn(1, 20)
        return ((clamped - 1) / 4) + 2
    }

    fun applyDamage(currentHp: Int, tempHp: Int, damage: Int): Pair<Int, Int> {
        if (damage <= 0) return currentHp to tempHp
        val absorbedByTemp = minOf(tempHp, damage)
        val remainingTemp = tempHp - absorbedByTemp
        val remainingDamage = damage - absorbedByTemp
        val newCurrentHp = (currentHp - remainingDamage).coerceAtLeast(0)
        return newCurrentHp to remainingTemp
    }
}
```
