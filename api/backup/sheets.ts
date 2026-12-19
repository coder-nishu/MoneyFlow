import type { VercelRequest, VercelResponse } from '@vercel/node'
import { and, eq } from 'drizzle-orm'
import { getDb } from '../../db/index.js'
import {
  authAccounts,
  backupRuns,
  budgets,
  financialAccounts,
  loans,
  recurringRules,
  savingsGoals,
  transactions,
  userPreferences,
} from '../../db/schema.js'
import { getSession, isSheetsConfigured } from '../_lib/auth.js'
import { sendError, sendJson } from '../_lib/http.js'

const SHEETS_TABS = [
  'Accounts',
  'Transactions',
  'Loans',
  'Budgets',
  'SavingsGoals',
  'RecurringRules',
]

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return sendError(res, 405, 'METHOD_NOT_ALLOWED', 'Only POST is allowed')
  }
  if (!isSheetsConfigured()) {
    return sendError(res, 503, 'SHEETS_NOT_CONFIGURED', 'Google Sheets backup is not configured')
  }
  const session = await getSession(req)
  if (!session) {
    return sendError(res, 401, 'UNAUTHORIZED', 'Authentication required')
  }

  const db = getDb()
  const runId = crypto.randomUUID()
  await db.insert(backupRuns).values({
    id: runId,
    userId: session.userId,
    destination: 'google_sheets',
    status: 'running',
  })

  try {
    const authRows = await db
      .select()
      .from(authAccounts)
      .where(and(eq(authAccounts.userId, session.userId), eq(authAccounts.provider, 'google')))
      .limit(1)

    const account = authRows[0]
    if (!account || !account.scope?.includes('drive.file')) {
      throw new Error('Google Sheets authorization required. Reconnect via Settings -> Backup.')
    }

    let accessToken = account.accessToken || ''
    if (account.refreshToken && (!account.expiresAt || account.expiresAt.getTime() < Date.now() + 60_000)) {
      const refreshRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: process.env.GOOGLE_CLIENT_ID || '',
          client_secret: process.env.GOOGLE_CLIENT_SECRET || '',
          refresh_token: account.refreshToken,
          grant_type: 'refresh_token',
        }),
      })
      if (!refreshRes.ok) {
        throw new Error('Failed to refresh Google access token. Please reconnect.')
      }
      const refreshed = (await refreshRes.json()) as { access_token: string; expires_in: number }
      accessToken = refreshed.access_token
      await db
        .update(authAccounts)
        .set({
          accessToken,
          expiresAt: new Date(Date.now() + refreshed.expires_in * 1000),
          updatedAt: new Date(),
        })
        .where(eq(authAccounts.id, account.id))
    }

    const [prefsRows, accs, txs, lns, bgts, goals, rules] = await Promise.all([
      db.select().from(userPreferences).where(eq(userPreferences.userId, session.userId)).limit(1),
      db.select().from(financialAccounts).where(eq(financialAccounts.userId, session.userId)),
      db.select().from(transactions).where(eq(transactions.userId, session.userId)),
      db.select().from(loans).where(eq(loans.userId, session.userId)),
      db.select().from(budgets).where(eq(budgets.userId, session.userId)),
      db.select().from(savingsGoals).where(eq(savingsGoals.userId, session.userId)),
      db.select().from(recurringRules).where(eq(recurringRules.userId, session.userId)),
    ])

    let spreadsheetId = prefsRows[0]?.sheetsSpreadsheetId
    if (!spreadsheetId) {
      const createRes = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          properties: { title: `MoneyFlow Backup (${session.email})` },
          sheets: SHEETS_TABS.map((title) => ({ properties: { title } })),
        }),
      })
      if (!createRes.ok) {
        throw new Error('Could not create Google Sheet backup file')
      }
      const created = (await createRes.json()) as { spreadsheetId: string }
      spreadsheetId = created.spreadsheetId
      await db
        .update(userPreferences)
        .set({ sheetsSpreadsheetId: spreadsheetId, updatedAt: new Date() })
        .where(eq(userPreferences.userId, session.userId))
    }

    const valueRanges = [
      {
        range: 'Accounts!A1',
        values: [
          ['ID', 'Name', 'Type', 'Currency', 'Opening Minor', 'Archived'],
          ...accs.map((a) => [a.id, a.name, a.type, a.currency, a.openingBalanceMinor, a.archived]),
        ],
      },
      {
        range: 'Transactions!A1',
        values: [
          ['ID', 'Date', 'Type', 'Amount Minor', 'Fee Minor', 'Account ID', 'Category ID', 'Payee', 'Notes'],
          ...txs
            .filter((t) => !t.deletedAt)
            .map((t) => [t.id, t.dateKey, t.type, t.amountMinor, t.feeMinor, t.accountId, t.categoryId ?? '', t.payee ?? '', t.notes ?? '']),
        ],
      },
      {
        range: 'Loans!A1',
        values: [
          ['ID', 'Title', 'Direction', 'Principal Minor', 'Status', 'Start Date', 'Due Date'],
          ...lns.map((l) => [l.id, l.title, l.direction, l.principalMinor, l.status, l.startDate, l.dueDate ?? '']),
        ],
      },
      {
        range: 'Budgets!A1',
        values: [
          ['ID', 'Name', 'Period', 'Amount Minor', 'Category ID', 'Rollover'],
          ...bgts.map((b) => [b.id, b.name, b.period, b.amountMinor, b.categoryId ?? '', b.rollover]),
        ],
      },
      {
        range: 'SavingsGoals!A1',
        values: [
          ['ID', 'Name', 'Category', 'Target Minor', 'Target Date', 'Priority'],
          ...goals.map((g) => [g.id, g.name, g.category, g.targetMinor, g.targetDate ?? '', g.priority]),
        ],
      },
      {
        range: 'RecurringRules!A1',
        values: [
          ['ID', 'Title', 'Type', 'Amount Minor', 'Frequency', 'Mode', 'Status'],
          ...rules.map((r) => [r.id, r.title, r.type, r.amountMinor, r.frequency, r.mode, r.status]),
        ],
      },
    ]

    const updateRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchUpdate`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ valueInputOption: 'RAW', data: valueRanges }),
      },
    )
    if (!updateRes.ok) {
      throw new Error('Failed to write backup rows to Google Sheets')
    }

    const total = accs.length + txs.length + lns.length + bgts.length + goals.length + rules.length
    await db
      .update(backupRuns)
      .set({
        status: 'success',
        recordCount: total,
        targetRef: `https://docs.google.com/spreadsheets/d/${spreadsheetId}`,
        completedAt: new Date(),
      })
      .where(eq(backupRuns.id, runId))

    return sendJson(res, 200, {
      ok: true,
      spreadsheetId,
      recordCount: total,
      url: `https://docs.google.com/spreadsheets/d/${spreadsheetId}`,
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Backup failed'
    await db
      .update(backupRuns)
      .set({ status: 'failed', errorMessage: message, completedAt: new Date() })
      .where(eq(backupRuns.id, runId))
    return sendError(res, 500, 'BACKUP_FAILED', message)
  }
}
