// We synchronize offline edits to Supabase using idempotency keys and keep local device storage lean at 90 days.
import type { SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseClient } from '../lib/supabaseClient';
import {
  LOCAL_LOG_RETENTION_DAYS,
  type FeedingEvent,
  type HealthEvent,
  type SyncQueueItem,
} from '../types/domain';
import type { BarfiqDatabase } from './barfiqDb';

export type SyncTransportFn = (item: SyncQueueItem) => Promise<void>;

export interface FlushSyncResult {
  syncedCount: number;
  failedCount: number;
  remainingQueueCount: number;
}

export interface PruneCacheResult {
  cutoffIso: string;
  prunedFeedingEvents: number;
  prunedFeedingSnapshots: number;
  prunedHealthEvents: number;
  prunedWeightRecords: number;
}

// Local-only device cache and pointer fields stay on the phone and are never sent as cloud table columns.
const LOCAL_ONLY_FIELDS = new Set([
  'syncStatus',
  'photoDataUrl',
  'attachmentDataUrl',
  'labelPhotoDataUrl',
  'activeCompositionVersionId',
  'activeVersionId',
  'authMode',
]);

// Some local tables hold extra display fields that cloud tables look up via joins instead.
const TABLE_LOCAL_ONLY_FIELDS: Record<string, Set<string>> = {
  household_members: new Set(['userEmail', 'displayName']),
};

// Cloud tables store certain nested snapshots under explicit `_json` column names.
const JSON_COLUMN_OVERRIDES: Record<string, string> = {
  mealSlotRoutines: 'meal_slot_routines_json',
  nutrientsKnownTotal: 'nutrients_known_total_json',
  nutrientsPer100g: 'nutrients_per_100g_json',
  frozenItems: 'frozen_items_json',
  proteinGramsByGroup: 'protein_grams_by_group_json',
  entityVersionRefs: 'entity_version_refs_json',
};

const TABLE_SPECIFIC_COLUMN_OVERRIDES: Record<string, Record<string, string>> = {
  feeding_events: { items: 'items_json' },
  planned_meals: { items: 'items_json' },
  recipe_versions: { lines: 'lines_json' },
  product_composition_versions: { lines: 'lines_json' },
};

// We translate local camelCase labels into Postgres snake_case column labels so cloud upserts match table schemas cleanly.
function toSnakeCaseKey(key: string): string {
  return key
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1_$2')
    .toLowerCase();
}

export function serializePayloadForPostgres(
  payload: Record<string, unknown>,
  entityTable?: string,
): Record<string, unknown> {
  const tableOverrides = entityTable ? TABLE_SPECIFIC_COLUMN_OVERRIDES[entityTable] : undefined;
  const tableIgnored = entityTable ? TABLE_LOCAL_ONLY_FIELDS[entityTable] : undefined;
  const serialized: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(payload)) {
    if (LOCAL_ONLY_FIELDS.has(key) || tableIgnored?.has(key) || value === undefined) {
      continue;
    }
    const mappedKey = tableOverrides?.[key] ?? JSON_COLUMN_OVERRIDES[key] ?? toSnakeCaseKey(key);
    serialized[mappedKey] = value;
  }

  return serialized;
}

// We translate a queued reservation record into the exact arguments expected by the cloud row-locking procedure.
function buildReserveStockRpcArgs(payload: Record<string, unknown>): Record<string, unknown> {
  if ('p_lock_token' in payload) {
    return payload;
  }
  return {
    p_household_id: payload.householdId ?? payload.household_id,
    p_stock_lot_id: payload.stockLotId ?? payload.stock_lot_id,
    p_meal_plan_id: payload.mealPlanId ?? payload.meal_plan_id,
    p_dog_id: payload.dogId ?? payload.dog_id,
    p_grams: payload.reservedGrams ?? payload.reserved_grams ?? payload.grams,
    p_lock_token: payload.lockToken ?? payload.lock_token,
    p_expires_at: payload.expiresAt ?? payload.expires_at,
  };
}

function buildReleasePlanRpcArgs(payload: Record<string, unknown>): Record<string, unknown> {
  if ('p_meal_plan_id' in payload) {
    return payload;
  }
  return {
    p_household_id: payload.householdId ?? payload.household_id,
    p_meal_plan_id: payload.mealPlanId ?? payload.meal_plan_id,
  };
}

// We build a cloud delivery courier bound to a Supabase client so both production sync and unit tests share one exact path.
export function createSupabaseSyncTransport(client: SupabaseClient): SyncTransportFn {
  return async (item: SyncQueueItem): Promise<void> => {
    const payload = JSON.parse(item.payloadJson) as Record<string, unknown>;

    if (item.operation === 'FEEDING_WITH_STOCK') {
      const { error } = await client.rpc('apply_feeding_with_stock_deduction', payload);
      if (error) {
        throw new Error(error.message);
      }
      return;
    }

    if (item.operation === 'RESERVE_STOCK') {
      const { error } = await client.rpc(
        'reserve_stock_for_plan',
        buildReserveStockRpcArgs(payload),
      );
      if (error) {
        throw new Error(error.message);
      }
      return;
    }

    if (item.operation === 'RELEASE_PLAN_RESERVATIONS') {
      const { error } = await client.rpc(
        'release_plan_reservations',
        buildReleasePlanRpcArgs(payload),
      );
      if (error) {
        throw new Error(error.message);
      }
      return;
    }

    if (item.operation === 'DELETE') {
      const { error } = await client.from(item.entityTable).delete().eq('id', item.entityId);
      if (error) {
        throw new Error(error.message);
      }
      return;
    }

    const serialized = serializePayloadForPostgres(payload, item.entityTable);
    // Reservations are created server-side via reserve_stock_for_plan (server UUID + unique lock_token),
    // so status/gram updates match on lock_token instead of client id to avoid unique-key conflicts.
    if (item.entityTable === 'stock_reservations' && typeof serialized.lock_token === 'string') {
      const { error } = await client
        .from('stock_reservations')
        .update({
          status: serialized.status,
          reserved_grams: serialized.reserved_grams,
        })
        .eq('lock_token', serialized.lock_token);
      if (error) {
        throw new Error(error.message);
      }
      return;
    }

    const { error } = await client.from(item.entityTable).upsert(serialized);
    if (error) {
      throw new Error(error.message);
    }
  };
}

// Default cloud transport pushes queued mutations safely to Supabase when online and configured.
async function defaultSupabaseTransport(item: SyncQueueItem): Promise<void> {
  const client = getSupabaseClient();
  if (!client) {
    // In local-only mode without cloud env credentials, keep the offline queue cleanly marked until connected.
    throw new Error('SUPABASE_NOT_CONFIGURED');
  }

  await createSupabaseSyncTransport(client)(item);
}

// We stamp the matching local vault record as SYNCED right after cloud delivery so 90-day housekeeping can safely trim old history.
async function markLocalEntitySynced(db: BarfiqDatabase, item: SyncQueueItem): Promise<void> {
  if (item.operation === 'DELETE') {
    return;
  }

  if (item.operation === 'RELEASE_PLAN_RESERVATIONS') {
    await db.stockReservations
      .where('mealPlanId')
      .equals(item.entityId)
      .filter((r) => r.status === 'RELEASED' && r.syncStatus !== 'SYNCED')
      .modify({ syncStatus: 'SYNCED' });
    return;
  }

  if (item.operation === 'FEEDING_WITH_STOCK') {
    const tx = await db.stockTransactions
      .where('idempotencyKey')
      .equals(item.idempotencyKey)
      .first();
    if (tx) {
      await db.stockTransactions.update(tx.id, { syncStatus: 'SYNCED' });
    }
    return;
  }

  const tableMap: Record<string, { update: (id: string, changes: { syncStatus: 'SYNCED' }) => Promise<number> }> = {
    user_legal_consents: db.userLegalConsents,
    households: db.households,
    household_members: db.householdMembers,
    invitations: db.invitations,
    dogs: db.dogs,
    dog_profile_versions: db.dogProfileVersions,
    dog_restrictions: db.dogRestrictions,
    catalog_items: db.catalogItems,
    community_verifications: db.communityVerifications,
    composition_reports: db.compositionReports,
    recipes: db.recipes,
    recipe_versions: db.recipeVersions,
    meal_plans: db.mealPlans,
    feeding_events: db.feedingEvents,
    feeding_snapshots: db.feedingSnapshots,
    storage_locations: db.storageLocations,
    stock_lots: db.stockLots,
    stock_reservations: db.stockReservations,
    stock_transactions: db.stockTransactions,
    shopping_lists: db.shoppingLists,
    shopping_items: db.shoppingItems,
    weight_records: db.weightRecords,
    health_events: db.healthEvents,
  };

  const targetTable = tableMap[item.entityTable];
  if (targetTable) {
    await targetTable.update(item.entityId, { syncStatus: 'SYNCED' });
  }
}

// We keep one active sync courier per local database so rapid reconnects or double-clicks never send duplicate requests.
const inFlightSyncByDb = new WeakMap<BarfiqDatabase, Promise<FlushSyncResult>>();

// We drain pending offline queue items one by one, stopping immediately when offline or unconfigured to avoid wasted disk writes.
export async function flushSyncQueue(
  db: BarfiqDatabase,
  transport: SyncTransportFn = defaultSupabaseTransport,
): Promise<FlushSyncResult> {
  const existing = inFlightSyncByDb.get(db);
  if (existing) {
    return existing;
  }

  const runPromise = (async (): Promise<FlushSyncResult> => {
    const queued = await db.syncQueue.orderBy('createdAt').toArray();
    let syncedCount = 0;
    let failedCount = 0;

    for (let idx = 0; idx < queued.length; idx += 1) {
      const item = queued[idx];
      try {
        await transport(item);
        await markLocalEntitySynced(db, item);
        await db.syncQueue.delete(item.id);
        syncedCount += 1;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Sync failed';
        // When cloud credentials are missing or the device is offline, exit early without rewriting every queued item.
        if (
          message === 'SUPABASE_NOT_CONFIGURED' ||
          /failed to fetch|networkerror|load failed/i.test(message)
        ) {
          failedCount += queued.length - idx;
          break;
        }
        failedCount += 1;
        await db.syncQueue.update(item.id, {
          attempts: item.attempts + 1,
          lastError: message,
        });
      }
    }

    const remainingQueueCount = await db.syncQueue.count();
    return { syncedCount, failedCount, remainingQueueCount };
  })();

  inFlightSyncByDb.set(db, runPromise);
  try {
    return await runPromise;
  } finally {
    inFlightSyncByDb.delete(db);
  }
}

// We keep active dog profiles and current freezer stock permanently, while trimming SYNCED logs older than 3 months.
// Unsynced PENDING_UPLOAD records are NEVER deleted so zero offline work is ever lost.
export async function pruneHistoricalLocalCache(
  db: BarfiqDatabase,
  referenceNowIso: string = new Date().toISOString(),
  retentionDays: number = LOCAL_LOG_RETENTION_DAYS,
): Promise<PruneCacheResult> {
  const nowMs = new Date(referenceNowIso).getTime();
  const cutoffIso = new Date(nowMs - retentionDays * 24 * 60 * 60 * 1000).toISOString();

  let prunedFeedingEvents = 0;
  let prunedFeedingSnapshots = 0;
  let prunedHealthEvents = 0;
  let prunedWeightRecords = 0;

  await db.transaction(
    'rw',
    [db.feedingEvents, db.feedingSnapshots, db.healthEvents, db.weightRecords],
    async () => {
      const oldFeedings = await db.feedingEvents
        .where('fedAt')
        .below(cutoffIso)
        .filter((e) => e.syncStatus === 'SYNCED')
        .toArray();
      if (oldFeedings.length > 0) {
        const ids = oldFeedings.map((e) => e.id);
        await db.feedingEvents.bulkDelete(ids);
        prunedFeedingEvents = ids.length;
      }

      const oldSnaps = await db.feedingSnapshots
        .where('capturedAt')
        .below(cutoffIso)
        .filter((s) => s.syncStatus === 'SYNCED')
        .toArray();
      if (oldSnaps.length > 0) {
        const ids = oldSnaps.map((s) => s.id);
        await db.feedingSnapshots.bulkDelete(ids);
        prunedFeedingSnapshots = ids.length;
      }

      const oldHealth = await db.healthEvents
        .where('occurredAt')
        .below(cutoffIso)
        .filter((h) => h.syncStatus === 'SYNCED')
        .toArray();
      if (oldHealth.length > 0) {
        const ids = oldHealth.map((h) => h.id);
        await db.healthEvents.bulkDelete(ids);
        prunedHealthEvents = ids.length;
      }

      const oldWeights = await db.weightRecords
        .where('recordedAt')
        .below(cutoffIso)
        .filter((w) => w.syncStatus === 'SYNCED')
        .toArray();
      if (oldWeights.length > 0) {
        const ids = oldWeights.map((w) => w.id);
        await db.weightRecords.bulkDelete(ids);
        prunedWeightRecords = ids.length;
      }
    },
  );

  return {
    cutoffIso,
    prunedFeedingEvents,
    prunedFeedingSnapshots,
    prunedHealthEvents,
    prunedWeightRecords,
  };
}

// When a user browses history older than 90 days, we fetch older records on-demand from Supabase when online.
export async function fetchOlderHistoryOnline(
  dogId: string,
  beforeIso: string,
): Promise<{
  feedingEvents: FeedingEvent[];
  healthEvents: HealthEvent[];
  fromCloud: boolean;
  error?: string;
}> {
  const client = getSupabaseClient();
  if (!client) {
    return { feedingEvents: [], healthEvents: [], fromCloud: false };
  }

  const [feedRes, healthRes] = await Promise.all([
    client
      .from('feeding_events')
      .select('*')
      .eq('dog_id', dogId)
      .lt('fed_at', beforeIso)
      .order('fed_at', { ascending: false })
      .limit(100),
    client
      .from('health_events')
      .select('*')
      .eq('dog_id', dogId)
      .lt('occurred_at', beforeIso)
      .order('occurred_at', { ascending: false })
      .limit(100),
  ]);

  if (feedRes.error || healthRes.error) {
    return {
      feedingEvents: [],
      healthEvents: [],
      fromCloud: false,
      error: feedRes.error?.message ?? healthRes.error?.message ?? 'Cloud history fetch failed',
    };
  }

  const feedingEvents: FeedingEvent[] = (feedRes.data ?? []).map((row) => ({
    id: row.id as string,
    householdId: row.household_id as string,
    dogId: row.dog_id as string,
    clientOperationId: row.client_operation_id as string,
    fedAt: row.fed_at as string,
    items: (row.items_json as FeedingEvent['items']) ?? [],
    notes: (row.notes as string) ?? '',
    hadSafetyOverride: Boolean(row.had_safety_override),
    loggedByUserId: row.logged_by_user_id as string,
    createdAt: row.created_at as string,
    syncStatus: 'SYNCED',
  }));

  const healthEvents: HealthEvent[] = (healthRes.data ?? []).map((row) => ({
    id: row.id as string,
    householdId: row.household_id as string,
    dogId: row.dog_id as string,
    eventType: row.event_type as HealthEvent['eventType'],
    occurredAt: row.occurred_at as string,
    title: row.title as string,
    stoolScore: (row.stool_score as number | null) ?? null,
    severity: (row.severity as number | null) ?? null,
    medicationDosage: (row.medication_dosage as string | null) ?? null,
    medicationFrequency: (row.medication_frequency as string | null) ?? null,
    vaccineBatch: (row.vaccine_batch as string | null) ?? null,
    nextDueDate: (row.next_due_date as string | null) ?? null,
    notes: (row.notes as string) ?? '',
    attachmentDataUrl: null,
    attachmentStoragePath: (row.attachment_storage_path as string | null) ?? null,
    syncStatus: 'SYNCED',
  }));

  return { feedingEvents, healthEvents, fromCloud: true };
}
