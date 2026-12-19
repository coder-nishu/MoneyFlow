import type { VercelRequest, VercelResponse } from '@vercel/node'
import { eq } from 'drizzle-orm'
import { getDb, isDatabaseConfigured } from '../../db/index.js'
import { recurringRules } from '../../db/schema.js'
import { sendError, sendJson } from '../_lib/http.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const secret = process.env.CRON_SECRET
  const authHeader = req.headers.authorization
  if (!secret || authHeader !== `Bearer ${secret}`) {
    return sendError(res, 401, 'UNAUTHORIZED', 'Invalid cron secret')
  }
  if (!isDatabaseConfigured()) {
    return sendJson(res, 200, { skipped: true, reason: 'Database not configured' })
  }

  // Note: Catch-up generation runs idempotently on client open/reconnect via the shared
  // recurrence engine. This endpoint records active rule counts for daily observability
  // without issuing artificial keep-alive queries.
  const db = getDb()
  const active = await db
    .select({ id: recurringRules.id })
    .from(recurringRules)
    .where(eq(recurringRules.status, 'active'))

  return sendJson(res, 200, {
    ok: true,
    activeRuleCount: active.length,
    checkedAt: new Date().toISOString(),
  })
}
