import type { VercelRequest, VercelResponse } from '@vercel/node'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { getDb } from '../db/index.js'
import {
  auditLogs,
  budgets,
  calendarExceptions,
  categories,
  contacts,
  financialAccounts,
  goalAllocations,
  ledgerEntries,
  loanRepayments,
  loans,
  notifications,
  recurringOccurrences,
  recurringRules,
  savingsGoals,
  transactions,
  userPreferences,
} from '../db/schema.js'
import { getSession } from './_lib/auth.js'
import { DEFAULT_CATEGORIES, ensureDefaultCategoriesForUser } from './_lib/defaultCategories.js'
import { checkRateLimit, getClientIp, sendError, sendJson } from './_lib/http.js'

const SyncMutationSchema = z.object({
  id: z.string().min(1),
  entity: z.enum([
    'preferences',
    'accounts',
    'categories',
    'transactions',
    'ledgerEntries',
    'recurringRules',
    'recurringOccurrences',
    'calendarExceptions',
    'contacts',
    'loans',
    'loanRepayments',
    'budgets',
    'savingsGoals',
    'goalAllocations',
    'notifications',
  ]),
  action: z.enum(['upsert', 'delete']),
  recordId: z.string().min(1),
  payload: z.record(z.string(), z.unknown()).optional(),
})

const SyncRequestSchema = z.object({
  mutations: z.array(SyncMutationSchema).max(500),
})

const TIMESTAMP_FIELDS = [
  'createdAt',
  'updatedAt',
  'occurredAt',
  'deletedAt',
  'expiresAt',
  'startedAt',
  'completedAt',
]

function sanitizePayload(raw: Record<string, unknown>, userId: string): Record<string, unknown> {
  const out: Record<string, unknown> = { ...raw, userId }
  // Remove client-only metadata fields not present in PostgreSQL tables
  delete out.receiptName
  for (const field of TIMESTAMP_FIELDS) {
    const val = out[field]
    if (typeof val === 'string' && val.length > 0) {
      const parsedDate = new Date(val)
      if (!Number.isNaN(parsedDate.getTime())) {
        out[field] = parsedDate
      } else {
        delete out[field]
      }
    } else if (val === null && (field === 'createdAt' || field === 'updatedAt')) {
      delete out[field]
    }
  }
  return out
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return sendError(res, 405, 'METHOD_NOT_ALLOWED', 'Only POST is allowed')
  }
  if (!checkRateLimit(`sync:${getClientIp(req)}`, 120, 60_000)) {
    return sendError(res, 429, 'RATE_LIMITED', 'Too many sync requests')
  }
  const session = await getSession(req)
  if (!session) {
    return sendError(res, 401, 'UNAUTHORIZED', 'Authentication required')
  }

  const parsed = SyncRequestSchema.safeParse(req.body)
  if (!parsed.success) {
    return sendError(res, 400, 'INVALID_PAYLOAD', 'Invalid sync payload', parsed.error.flatten())
  }

  const db = getDb()
  const uid = session.userId
  await ensureDefaultCategoriesForUser(db, uid)
  const appliedIds: string[] = []
  const errors: Array<{ id: string; error: string }> = []

  for (const m of parsed.data.mutations) {
    try {
      // Strictly overwrite userId with session userId & coerce ISO timestamp strings to Date
      const data = sanitizePayload(m.payload ?? {}, uid)

      if (m.action === 'delete') {
        switch (m.entity) {
          case 'accounts':
            await db.delete(financialAccounts).where(and(eq(financialAccounts.id, m.recordId), eq(financialAccounts.userId, uid)))
            break
          case 'categories':
            await db.delete(categories).where(and(eq(categories.id, m.recordId), eq(categories.userId, uid)))
            break
          case 'transactions':
            await db.update(transactions).set({ deletedAt: new Date(), updatedAt: new Date() }).where(and(eq(transactions.id, m.recordId), eq(transactions.userId, uid)))
            await db.delete(ledgerEntries).where(and(eq(ledgerEntries.transactionId, m.recordId), eq(ledgerEntries.userId, uid)))
            break
          case 'ledgerEntries':
            await db.delete(ledgerEntries).where(and(eq(ledgerEntries.id, m.recordId), eq(ledgerEntries.userId, uid)))
            break
          case 'recurringRules':
            await db.delete(recurringRules).where(and(eq(recurringRules.id, m.recordId), eq(recurringRules.userId, uid)))
            break
          case 'recurringOccurrences':
            await db.delete(recurringOccurrences).where(and(eq(recurringOccurrences.id, m.recordId), eq(recurringOccurrences.userId, uid)))
            break
          case 'calendarExceptions':
            await db.delete(calendarExceptions).where(and(eq(calendarExceptions.id, m.recordId), eq(calendarExceptions.userId, uid)))
            break
          case 'contacts':
            await db.delete(contacts).where(and(eq(contacts.id, m.recordId), eq(contacts.userId, uid)))
            break
          case 'loans':
            await db.delete(loans).where(and(eq(loans.id, m.recordId), eq(loans.userId, uid)))
            break
          case 'loanRepayments':
            await db.delete(loanRepayments).where(and(eq(loanRepayments.id, m.recordId), eq(loanRepayments.userId, uid)))
            break
          case 'budgets':
            await db.delete(budgets).where(and(eq(budgets.id, m.recordId), eq(budgets.userId, uid)))
            break
          case 'savingsGoals':
            await db.delete(savingsGoals).where(and(eq(savingsGoals.id, m.recordId), eq(savingsGoals.userId, uid)))
            break
          case 'goalAllocations':
            await db.delete(goalAllocations).where(and(eq(goalAllocations.id, m.recordId), eq(goalAllocations.userId, uid)))
            break
          case 'notifications':
            await db.delete(notifications).where(and(eq(notifications.id, m.recordId), eq(notifications.userId, uid)))
            break
          case 'preferences':
            break
        }
      } else {
        switch (m.entity) {
          case 'preferences':
            await db
              .insert(userPreferences)
              .values(data as typeof userPreferences.$inferInsert)
              .onConflictDoUpdate({
                target: userPreferences.userId,
                set: { ...(data as Partial<typeof userPreferences.$inferInsert>), updatedAt: new Date() },
              })
            break
          case 'accounts':
            await db
              .insert(financialAccounts)
              .values({ ...(data as typeof financialAccounts.$inferInsert), id: m.recordId })
              .onConflictDoUpdate({
                target: financialAccounts.id,
                set: { ...(data as Partial<typeof financialAccounts.$inferInsert>), updatedAt: new Date() },
              })
            break
          case 'categories':
            await db
              .insert(categories)
              .values({ ...(data as typeof categories.$inferInsert), id: m.recordId })
              .onConflictDoUpdate({
                target: categories.id,
                set: { ...(data as Partial<typeof categories.$inferInsert>), updatedAt: new Date() },
              })
            break
          case 'transactions': {
            // Ensure categoryId exists to avoid FK failure on default categories
            let safeCategoryId = typeof data.categoryId === 'string' ? data.categoryId : null
            if (safeCategoryId) {
              const catRow = await db
                .select({ id: categories.id, userId: categories.userId })
                .from(categories)
                .where(eq(categories.id, safeCategoryId))
                .limit(1)
              if (!catRow[0]) {
                const defaultDef = DEFAULT_CATEGORIES.find((c) => c.id === safeCategoryId)
                if (defaultDef) {
                  await db
                    .insert(categories)
                    .values({ ...defaultDef, userId: uid, parentId: null, archived: false })
                    .onConflictDoNothing()
                } else {
                  safeCategoryId = null
                }
              } else if (catRow[0].userId !== uid) {
                // Shared default category owned by another user — keep transaction sync safe
                safeCategoryId = null
              }
            }

            await db
              .insert(transactions)
              .values({
                ...(data as typeof transactions.$inferInsert),
                id: m.recordId,
                categoryId: safeCategoryId,
                occurredAt: data.occurredAt instanceof Date ? data.occurredAt : new Date(),
              })
              .onConflictDoUpdate({
                target: transactions.id,
                set: {
                  ...(data as Partial<typeof transactions.$inferInsert>),
                  categoryId: safeCategoryId,
                  userId: uid,
                  updatedAt: new Date(),
                },
              })
            break
          }
          case 'ledgerEntries':
            await db
              .insert(ledgerEntries)
              .values({ ...(data as typeof ledgerEntries.$inferInsert), id: m.recordId })
              .onConflictDoNothing()
            break
          case 'recurringRules':
            await db
              .insert(recurringRules)
              .values({ ...(data as typeof recurringRules.$inferInsert), id: m.recordId })
              .onConflictDoUpdate({
                target: recurringRules.id,
                set: { ...(data as Partial<typeof recurringRules.$inferInsert>), updatedAt: new Date() },
              })
            break
          case 'recurringOccurrences':
            await db
              .insert(recurringOccurrences)
              .values({ ...(data as typeof recurringOccurrences.$inferInsert), id: m.recordId })
              .onConflictDoNothing()
            break
          case 'calendarExceptions':
            await db
              .insert(calendarExceptions)
              .values({ ...(data as typeof calendarExceptions.$inferInsert), id: m.recordId })
              .onConflictDoNothing()
            break
          case 'contacts':
            await db
              .insert(contacts)
              .values({ ...(data as typeof contacts.$inferInsert), id: m.recordId })
              .onConflictDoUpdate({
                target: contacts.id,
                set: { ...(data as Partial<typeof contacts.$inferInsert>), updatedAt: new Date() },
              })
            break
          case 'loans':
            await db
              .insert(loans)
              .values({ ...(data as typeof loans.$inferInsert), id: m.recordId })
              .onConflictDoUpdate({
                target: loans.id,
                set: { ...(data as Partial<typeof loans.$inferInsert>), updatedAt: new Date() },
              })
            break
          case 'loanRepayments':
            await db
              .insert(loanRepayments)
              .values({ ...(data as typeof loanRepayments.$inferInsert), id: m.recordId })
              .onConflictDoNothing()
            break
          case 'budgets':
            await db
              .insert(budgets)
              .values({ ...(data as typeof budgets.$inferInsert), id: m.recordId })
              .onConflictDoUpdate({
                target: budgets.id,
                set: { ...(data as Partial<typeof budgets.$inferInsert>), updatedAt: new Date() },
              })
            break
          case 'savingsGoals':
            await db
              .insert(savingsGoals)
              .values({ ...(data as typeof savingsGoals.$inferInsert), id: m.recordId })
              .onConflictDoUpdate({
                target: savingsGoals.id,
                set: { ...(data as Partial<typeof savingsGoals.$inferInsert>), updatedAt: new Date() },
              })
            break
          case 'goalAllocations':
            await db
              .insert(goalAllocations)
              .values({ ...(data as typeof goalAllocations.$inferInsert), id: m.recordId })
              .onConflictDoNothing()
            break
          case 'notifications':
            await db
              .insert(notifications)
              .values({ ...(data as typeof notifications.$inferInsert), id: m.recordId })
              .onConflictDoNothing()
            break
        }
      }
      appliedIds.push(m.id)
    } catch (err) {
      // Log full detail server-side, never leak raw SQL/params to clients
      console.error('Sync mutation failed', { id: m.id, entity: m.entity, action: m.action, err })
      errors.push({ id: m.id, error: `Failed to sync ${m.entity} (${m.action})` })
    }
  }

  if (appliedIds.length > 0) {
    await db.insert(auditLogs).values({
      id: crypto.randomUUID(),
      userId: uid,
      action: 'sync.batch',
      entityType: 'sync',
      metadata: { appliedCount: appliedIds.length, errorCount: errors.length },
    })
  }

  return sendJson(res, 200, {
    appliedIds,
    errors,
    serverTime: new Date().toISOString(),
  })
}
