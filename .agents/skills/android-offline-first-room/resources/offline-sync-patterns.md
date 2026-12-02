# Offline-First Room & Supabase Sync Patterns

## 1. Synchronized Room Entity & DAO

```kotlin
enum class SyncStatus { SYNCED, PENDING_UPLOAD, PENDING_DELETE }

@Entity(
    tableName = "characters",
    indices = [
        Index(value = ["user_id"]),
        Index(value = ["sync_status"])
    ]
)
data class CharacterEntity(
    @PrimaryKey val id: String,
    @ColumnInfo(name = "user_id") val userId: String,
    @ColumnInfo(name = "character_name") val characterName: String,
    @ColumnInfo(name = "total_level") val totalLevel: Int,
    @ColumnInfo(name = "sheet_data") val sheetData: SheetDataPayload,
    @ColumnInfo(name = "local_portrait_path") val localPortraitPath: String?,
    @ColumnInfo(name = "remote_portrait_path") val remotePortraitPath: String?,
    @ColumnInfo(name = "version") val version: Long,
    @ColumnInfo(name = "updated_at") val updatedAt: Long,
    @ColumnInfo(name = "sync_status") val syncStatus: SyncStatus
)

@Dao
interface CharacterDao {
    @Query("SELECT * FROM characters WHERE id = :id AND sync_status != 'PENDING_DELETE'")
    fun observeCharacter(id: String): Flow<CharacterEntity?>

    @Query("SELECT * FROM characters WHERE sync_status = :status")
    suspend fun getCharactersByStatus(status: SyncStatus): List<CharacterEntity>

    @Upsert
    suspend fun upsertCharacter(entity: CharacterEntity)
}
```

## 2. Optimistic Local Mutation + Non-Blocking Remote Sync

```kotlin
suspend fun updateSheet(id: String, transform: (SheetDataPayload) -> SheetDataPayload) =
    withContext(Dispatchers.IO) {
        val current = characterDao.getById(id) ?: return@withContext
        val updated = current.copy(
            sheetData = transform(current.sheetData),
            version = current.version + 1,
            updatedAt = System.currentTimeMillis(),
            syncStatus = SyncStatus.PENDING_UPLOAD
        )
        characterDao.upsertCharacter(updated)
        syncScheduler.enqueueImmediateSync(id)
    }
```
