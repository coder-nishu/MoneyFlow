import type { VercelRequest, VercelResponse } from '@vercel/node'
import { eq } from 'drizzle-orm'
import { getDb } from '../db/index.js'
import {
  backupRuns,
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
import { ensureDefaultCategoriesForUser } from './_lib/defaultCategories.js'
import { sendError, sendJson } from './_lib/http.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    return sendError(res, 405, 'METHOD_NOT_ALLOWED', 'Only GET is allowed')
  }
  const session = await getSession(req)
  if (!session) {
    return sendError(res, 401, 'UNAUTHORIZED', 'Authentication required')
  }

  try {
    const db = getDb()
    const uid = session.userId
    await ensureDefaultCategoriesForUser(db, uid)

    const [
      prefs,
      accountsList,
      categoriesList,
      transactionsList,
      ledgerList,
      recurringRulesList,
      recurringOccurrencesList,
      exceptionsList,
      contactsList,
      loansList,
      repaymentsList,
      budgetsList,
      goalsList,
      allocationsList,
      notificationsList,
      backupsList,
    ] = await Promise.all([
      db.select().from(userPreferences).where(eq(userPreferences.userId, uid)).limit(1),
      db.select().from(financialAccounts).where(eq(financialAccounts.userId, uid)),
      db.select().from(categories).where(eq(categories.userId, uid)),
      db.select().from(transactions).where(eq(transactions.userId, uid)),
      db.select().from(ledgerEntries).where(eq(ledgerEntries.userId, uid)),
      db.select().from(recurringRules).where(eq(recurringRules.userId, uid)),
      db.select().from(recurringOccurrences).where(eq(recurringOccurrences.userId, uid)),
      db.select().from(calendarExceptions).where(eq(calendarExceptions.userId, uid)),
      db.select().from(contacts).where(eq(contacts.userId, uid)),
      db.select().from(loans).where(eq(loans.userId, uid)),
      db.select().from(loanRepayments).where(eq(loanRepayments.userId, uid)),
      db.select().from(budgets).where(eq(budgets.userId, uid)),
      db.select().from(savingsGoals).where(eq(savingsGoals.userId, uid)),
      db.select().from(goalAllocations).where(eq(goalAllocations.userId, uid)),
      db.select().from(notifications).where(eq(notifications.userId, uid)),
      db.select().from(backupRuns).where(eq(backupRuns.userId, uid)),
    ])

    return sendJson(res, 200, {
      user: session,
      preferences: prefs[0] ?? null,
      accounts: accountsList,
      categories: categoriesList,
      transactions: transactionsList.filter((t) => !t.deletedAt),
      ledgerEntries: ledgerList,
      recurringRules: recurringRulesList,
      recurringOccurrences: recurringOccurrencesList,
      calendarExceptions: exceptionsList,
      contacts: contactsList,
      loans: loansList,
      loanRepayments: repaymentsList,
      budgets: budgetsList,
      savingsGoals: goalsList,
      goalAllocations: allocationsList,
      notifications: notificationsList,
      backupRuns: backupsList,
      serverTime: new Date().toISOString(),
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Database temporarily unavailable'
    return sendError(res, 503, 'DB_ERROR', message)
  }
}
