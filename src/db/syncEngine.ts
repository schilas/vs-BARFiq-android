// We synchronize offline edits to Supabase using idempotency keys and keep local device storage lean at 90 days.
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

// Default cloud transport pushes queued mutations safely to Supabase when online and configured.
async function defaultSupabaseTransport(item: SyncQueueItem): Promise<void> {
  const client = getSupabaseClient();
  if (!client) {
    // In local-only mode without cloud env credentials, keep the offline queue cleanly marked until connected.
    throw new Error('SUPABASE_NOT_CONFIGURED');
  }

  const payload = JSON.parse(item.payloadJson) as Record<string, unknown>;

  if (item.operation === 'FEEDING_WITH_STOCK') {
    const { error } = await client.rpc('apply_feeding_with_stock_deduction', payload);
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

  const { error } = await client.from(item.entityTable).upsert(payload);
  if (error) {
    throw new Error(error.message);
  }
}

// We drain pending offline queue items one by one, leaving failed items safely queued for the next reconnect.
export async function flushSyncQueue(
  db: BarfiqDatabase,
  transport: SyncTransportFn = defaultSupabaseTransport,
): Promise<FlushSyncResult> {
  const queued = await db.syncQueue.orderBy('createdAt').toArray();
  let syncedCount = 0;
  let failedCount = 0;

  for (const item of queued) {
    try {
      await transport(item);
      await db.syncQueue.delete(item.id);
      syncedCount += 1;
    } catch (err) {
      failedCount += 1;
      const message = err instanceof Error ? err.message : 'Sync failed';
      await db.syncQueue.update(item.id, {
        attempts: item.attempts + 1,
        lastError: message,
      });
    }
  }

  const remainingQueueCount = await db.syncQueue.count();
  return { syncedCount, failedCount, remainingQueueCount };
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
): Promise<{ feedingEvents: FeedingEvent[]; healthEvents: HealthEvent[]; fromCloud: boolean }> {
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
