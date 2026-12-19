import type { VercelRequest, VercelResponse } from '@vercel/node'
import { revokeSession } from '../_lib/auth.js'
import { sendError, sendJson } from '../_lib/http.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return sendError(res, 405, 'METHOD_NOT_ALLOWED', 'Only POST is allowed')
  }
  await revokeSession(req, res)
  return sendJson(res, 200, { ok: true })
}
