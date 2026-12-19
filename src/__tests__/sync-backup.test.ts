import { describe, expect, it, vi } from 'vitest'
import { exportTransactionsToCsv, parseBackupJson, parseTransactionsCsv, serializeBackupJson } from '../lib/csv'
import { clearUserData, db, loadUserDataset } from '../lib/db'
import { buildSampleDataset } from '../lib/sample-data'
import { enqueueSyncMutation, flushSyncQueue, getPendingSyncCount, squashPendingUpserts } from '../lib/sync'

describe('IndexedDB isolation, sync queue & backups', () => {
  it('isolates data strictly per userId and clears on logout', async () => {
    const sampleA = buildSampleDataset('user-a')
    await db.accounts.bulkPut(sampleA.accounts)
    await db.transactions.bulkPut(sampleA.transactions)

    const dataA = await loadUserDataset('user-a')
    const dataB = await loadUserDataset('user-b')

    expect(dataA.accounts.length).toBeGreaterThan(0)
    expect(dataB.accounts.length).toBe(0)

    await clearUserData('user-a')
    const afterClear = await loadUserDataset('user-a')
    expect(afterClear.accounts.length).toBe(0)
  })

  it('queues offline sync mutations per user and flushes cleanly when back online', async () => {
    await enqueueSyncMutation({
      userId: 'sync-u1',
      entity: 'transactions',
      action: 'upsert',
      recordId: 'tx-1',
      payload: { amountMinor: 1000 },
    })
    await enqueueSyncMutation({
      userId: 'sync-u1',
      entity: 'transactions',
      action: 'upsert',
      recordId: 'tx-2',
      payload: { amountMinor: 2500 },
    })
    expect(await getPendingSyncCount('sync-u1')).toBe(2)
    expect(await getPendingSyncCount('sync-u2')).toBe(0)

    // Network failure keeps queue intact (safe across reloads)
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline') }))
    const failed = await flushSyncQueue('sync-u1')
    expect(failed.applied).toBe(0)
    expect(failed.remaining).toBe(2)

    // When back online, auto-flush drains everything
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body ?? '{}')) as { mutations: Array<{ id: string }> }
        return new Response(
          JSON.stringify({ appliedIds: body.mutations.map((m) => m.id), errors: [] }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      }),
    )
    const ok = await flushSyncQueue('sync-u1')
    expect(ok.applied).toBe(2)
    expect(ok.remaining).toBe(0)
    await clearUserData('sync-u1')
    vi.unstubAllGlobals()
  })

  it('squashes pending unsynced upserts when a record is deleted locally', async () => {
    await enqueueSyncMutation({
      userId: 'sq-u1',
      entity: 'transactions',
      action: 'upsert',
      recordId: 'tx-unsynced',
      payload: { amountMinor: 100 },
    })
    await enqueueSyncMutation({
      userId: 'sq-u1',
      entity: 'ledgerEntries',
      action: 'upsert',
      recordId: 'le-1',
      payload: { amountMinor: 100 },
    })
    expect(await getPendingSyncCount('sq-u1')).toBe(2)

    const didSquash = await squashPendingUpserts('sq-u1', 'transactions', ['tx-unsynced'])
    expect(didSquash).toBe(true)
    await squashPendingUpserts('sq-u1', 'ledgerEntries', ['le-1'])
    expect(await getPendingSyncCount('sq-u1')).toBe(0)
    await clearUserData('sq-u1')
  })

  it('round-trips JSON backup and validates format', () => {
    const sample = buildSampleDataset('backup-u1')
    const json = serializeBackupJson(sample)
    const restored = parseBackupJson(json)
    expect(restored.accounts.length).toBe(sample.accounts.length)
    expect(restored.transactions.length).toBe(sample.transactions.length)
    expect(() => parseBackupJson('{"format":"wrong"}')).toThrow()
  })

  it('exports and imports CSV transactions with deduplication idempotency keys', () => {
    const sample = buildSampleDataset('csv-u1')
    const csv = exportTransactionsToCsv(sample.transactions, sample.accounts, sample.categories)
    const parsed = parseTransactionsCsv(csv, 'csv-u1', sample.accounts, sample.categories)
    expect(parsed.imported.length).toBe(sample.transactions.length)
    expect(parsed.skipped).toBe(0)
  })
})
