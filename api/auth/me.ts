import type { VercelRequest, VercelResponse } from '@vercel/node'
import { getSession } from '../_lib/auth.js'
import { sendError, sendJson } from '../_lib/http.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    return sendError(res, 405, 'METHOD_NOT_ALLOWED', 'Only GET is allowed')
  }
  const session = await getSession(req)
  if (!session) {
    return sendError(res, 401, 'UNAUTHORIZED', 'Not signed in')
  }
  return sendJson(res, 200, {
    user: {
      id: session.userId,
      email: session.email,
      name: session.name,
      avatarUrl: session.avatarUrl,
    },
  })
}
