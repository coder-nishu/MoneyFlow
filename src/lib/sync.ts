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

export async function flushSyncQueue(userId: string): Promise<{
  applied: number
  failed: number
  remaining: number
}> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { applied: 0, failed: 0, remaining: await getPendingSyncCount(userId) }
  }

  const pending = await db.syncQueue
    .where('userId')
    .equals(userId)
    .sortBy('createdAt')

  if (pending.length === 0) {
    return { applied: 0, failed: 0, remaining: 0 }
  }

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
      return { applied: 0, failed: batch.length, remaining: pending.length }
    }
    const result = (await res.json()) as { appliedIds?: string[]; errors?: Array<{ id: string }> }
    const appliedIds = result.appliedIds ?? []
    if (appliedIds.length > 0) {
      await db.syncQueue.bulkDelete(appliedIds)
    }
    return {
      applied: appliedIds.length,
      failed: result.errors?.length ?? 0,
      remaining: await getPendingSyncCount(userId),
    }
  } catch {
    return { applied: 0, failed: batch.length, remaining: pending.length }
  }
}
