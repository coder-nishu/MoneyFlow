import type { AuthUser, SyncEntity, SyncMutation } from '../types/domain'
import { db } from './db'
import { generateId } from './utils'

export interface HealthResponse {
  status: string
  dbConfigured: boolean
  authConfigured: boolean
  sheetsConfigured: boolean
  mode: 'cloud' | 'local-only'
  serverTime: string
}

export async function checkServerHealth(): Promise<HealthResponse | null> {
  try {
    const res = await fetch('/api/health', { cache: 'no-store' })
    if (!res.ok) return null
    const ct = res.headers.get('content-type') ?? ''
    if (!ct.includes('application/json')) return null
    return (await res.json()) as HealthResponse
  } catch {
    return null
  }
}

export async function fetchCurrentUser(): Promise<AuthUser | null> {
  try {
    const res = await fetch('/api/auth/me', { credentials: 'include', cache: 'no-store' })
    if (!res.ok) return null
    const data = (await res.json()) as { user?: AuthUser }
    return data.user ?? null
  } catch {
    return null
  }
}

export async function enqueueSyncMutation(params: {
  userId: string
  entity: SyncEntity
  action: 'upsert' | 'delete'
  recordId: string
  payload?: Record<string, unknown>
}): Promise<void> {
  const mutation: SyncMutation = {
    id: generateId('mut'),
    userId: params.userId,
    entity: params.entity,
    action: params.action,
    recordId: params.recordId,
    payload: params.payload,
    createdAt: new Date().toISOString(),
    attempts: 0,
  }
  await db.syncQueue.put(mutation)
}

export async function getPendingSyncCount(userId: string): Promise<number> {
  return db.syncQueue.where('userId').equals(userId).count()
}

/**
 * Cancels pending `upsert` mutations for records that were deleted before ever
 * syncing to the server. Returns true if at least one unsynced upsert was squashed.
 */
export async function squashPendingUpserts(
  userId: string,
  entity: SyncEntity,
  recordIds: string[],
): Promise<boolean> {
  if (recordIds.length === 0) return false
  const idSet = new Set(recordIds)
  const matches = await db.syncQueue
    .where('userId')
    .equals(userId)
    .filter((m) => m.entity === entity && m.action === 'upsert' && idSet.has(m.recordId))
    .toArray()
  if (matches.length === 0) return false
  await db.syncQueue.bulkDelete(matches.map((m) => m.id))
  return true
}

const inFlightFlushes = new Map<string, Promise<{ applied: number; failed: number; remaining: number }>>()

export async function flushSyncQueue(userId: string): Promise<{
  applied: number
  failed: number
  remaining: number
}> {
  const existing = inFlightFlushes.get(userId)
  if (existing) return existing

  const run = (async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return { applied: 0, failed: 0, remaining: await getPendingSyncCount(userId) }
    }

    let totalApplied = 0
    let totalFailed = 0

    // Drain queue in batches of 100 until empty or a batch fails
    while (true) {
      const pending = await db.syncQueue
        .where('userId')
        .equals(userId)
        .sortBy('createdAt')

      if (pending.length === 0) break

      const batch = pending.slice(0, 100)
      try {
        const res = await fetch('/api/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            mutations: batch.map((m) => ({
              id: m.id,
              entity: m.entity,
              action: m.action,
              recordId: m.recordId,
              payload: m.payload,
            })),
          }),
        })
        if (!res.ok) {
          totalFailed += batch.length
          break
        }
        const result = (await res.json()) as {
          appliedIds?: string[]
          errors?: Array<{ id: string }>
        }
        const appliedIds = result.appliedIds ?? []
        if (appliedIds.length > 0) {
          await db.syncQueue.bulkDelete(appliedIds)
          totalApplied += appliedIds.length
        }
        const errCount = result.errors?.length ?? 0
        totalFailed += errCount
        // Stop looping if nothing made progress so we don't spin on persistent errors
        if (appliedIds.length === 0 || errCount > 0) break
      } catch {
        totalFailed += batch.length
        break
      }
    }

    return {
      applied: totalApplied,
      failed: totalFailed,
      remaining: await getPendingSyncCount(userId),
    }
  })()

  inFlightFlushes.set(userId, run)
  try {
    return await run
  } finally {
    inFlightFlushes.delete(userId)
  }
}
