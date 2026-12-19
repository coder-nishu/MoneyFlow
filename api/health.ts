import type { VercelRequest, VercelResponse } from '@vercel/node'
import { isDatabaseConfigured } from '../db/index.js'
import { isAuthConfigured, isSheetsConfigured } from './_lib/auth.js'
import { sendJson } from './_lib/http.js'

export default function handler(_req: VercelRequest, res: VercelResponse) {
  const dbConfigured = isDatabaseConfigured()
  const authConfigured = isAuthConfigured()
  const sheetsConfigured = isSheetsConfigured()
  return sendJson(res, 200, {
    status: 'ok',
    dbConfigured,
    authConfigured,
    sheetsConfigured,
    mode: dbConfigured && authConfigured ? 'cloud' : 'local-only',
    serverTime: new Date().toISOString(),
  })
}
