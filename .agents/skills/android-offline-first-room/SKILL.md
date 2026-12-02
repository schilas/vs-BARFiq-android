---
name: android-offline-first-room
description: Designs and implements offline-first Android data layers using Room SQLite as the single source of truth with optimistic concurrency and background cloud sync (such as Supabase PostgreSQL and Storage). Make sure to use this skill whenever the user builds local persistence, Room entities, DAOs, TypeConverters, offline caching, or multi-device data synchronization, even if they only mention saving data or connecting to Supabase.
---

# Android Offline-First Room

Architectural rules for building zero-latency, offline-first Android persistence with Room SQLite as the single source of truth and reliable background synchronization with remote backends like Supabase.

## When to use this skill

- Designing Room `@Entity` tables, `@Dao` interfaces, or `RoomDatabase` configurations
- Serializing nested domain objects (JSONB structures, arrays of items, spells, or custom overrides) via Room `@TypeConverter`
- Implementing offline-first repositories where the UI reads exclusively from local `Flow<T>` streams
- Synchronizing local SQLite edits and binary files with Supabase PostgreSQL and Supabase Storage across multiple devices

## Workflow

1. Define the Room `@Entity` schema with explicit sync metadata (`version`, `updatedAt`, `syncStatus`) so local edits never block on network availability.
2. Implement deterministic `kotlinx.serialization` `@TypeConverter` classes for complex nested JSON structures.
3. Expose reactive `Flow<Entity>` queries from the Room `@Dao` as the single source of truth for the UI layer.
4. Write all user mutations to Room immediately inside a transaction, marking `syncStatus = SyncStatus.PENDING_UPLOAD` and incrementing the local `version`.
5. Trigger background upsert synchronization to the remote backend (Supabase PostgREST / Storage) and reconcile version conflicts cleanly.

## Instructions

### 1. Room as the Single Source of Truth (SSOT)

The UI must never await a network call to display or mutate user data. Waiting on remote calls causes UI freezes during spotty connectivity and loses data if the app closes mid-session.

- Expose all read operations from the repository as `Flow<DomainModel>` backed directly by Room `@Dao` queries.
- Perform every create, update, or counter step directly against Room first on `Dispatchers.IO`.
- Never return raw network DTOs to ViewModels; always upsert remote responses into Room and let the active Room `Flow` emit the updated state to the UI.

### 2. Sync Metadata and Optimistic Concurrency

When a user switches between a foldable phone and a tablet, both devices may edit the same record while offline or on separate networks.

- Include these columns on every synchronized Room `@Entity`:
  - `id: String` (UUID primary key generated client-side so records can be created offline)
  - `version: Long` (monotonically incremented on every local edit)
  - `updatedAt: Long` (epoch milliseconds in UTC)
  - `syncStatus: SyncStatus` (`SYNCED`, `PENDING_UPLOAD`, `PENDING_DELETE`, `CONFLICT`)
- When pushing `PENDING_UPLOAD` rows to Supabase, compare `version` numbers. If the remote `version` is higher than the local base version, resolve the conflict deterministically (last-write-wins by `updatedAt` or field-level merge) before marking `syncStatus = SyncStatus.SYNCED`.

### 3. Safe TypeConverters for Nested JSONB Data

Storing complex, user-customizable structures (such as 18+ skill rows, multi-column equipment lists, or 9 levels of spell slots) across dozens of relational join tables slows down local queries and complicates Supabase JSONB mapping.

- Store cohesive document trees as strongly typed Kotlin `@Serializable` classes converted via `kotlinx.serialization.json.Json` inside a Room `@TypeConverter`.
- Configure the `Json` instance with `ignoreUnknownKeys = true` and `encodeDefaults = true` so schema evolution never crashes existing local databases.

```kotlin
// DO: Resilient kotlinx.serialization TypeConverter
object SheetDataConverters {
    private val json = Json {
        ignoreUnknownKeys = true
        encodeDefaults = true
    }

    @TypeConverter
    fun fromSheetData(data: SheetDataPayload): String =
        json.encodeToString(SheetDataPayload.serializer(), data)

    @TypeConverter
    fun toSheetData(raw: String): SheetDataPayload =
        json.decodeFromString(SheetDataPayload.serializer(), raw)
}
```

### 4. Uncompressed Binary Media Caching

Large binary assets (such as full-resolution character portraits) must not be stored as SQLite `BLOB` columns because Android's `CursorWindow` has a hard 2 MB limit that crashes queries with `SQLiteBlobTooBigException`.

- Save full-resolution images as raw files in `context.filesDir` (e.g., `portraits/{character_id}_original.png`).
- Store only the local file URI/path and remote Supabase Storage object path (`{user_id}/{character_id}/portrait_original.ext`) inside the Room entity.
- Queue raw binary uploads and downloads separately from JSON metadata sync so text edits sync in milliseconds even when a 20 MB portrait is uploading.

## Gotchas

- **Storing large bitmaps in Room**: Never use `ByteArray` columns for high-resolution photos; `CursorWindow` overflows at 2 MB. Always store file paths in Room and raw bytes on disk.
- **Unindexed foreign keys**: Always add `indices = [Index(value = ["user_id"]), Index(value = ["sync_status"])]` to `@Entity` definitions so background sync queries do not perform full table scans.
- **Destructive migrations**: Never enable `.fallbackToDestructiveMigration()` in production builds without an explicit backup, as it wipes unsynced offline data on schema updates.
