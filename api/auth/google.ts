import type { VercelRequest, VercelResponse } from '@vercel/node'
import {
  generateRandomToken,
  isAuthConfigured,
  OAUTH_STATE_COOKIE_NAME,
} from '../_lib/auth.js'
import { appendCookie, sendError, serializeCookie } from '../_lib/http.js'

export default function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    return sendError(res, 405, 'METHOD_NOT_ALLOWED', 'Only GET is allowed')
  }
  if (!isAuthConfigured()) {
    return sendError(
      res,
      503,
      'AUTH_NOT_CONFIGURED',
      'Google OAuth / Neon database environment variables are not configured.',
    )
  }

  const requestSheets = req.query.sheets === '1'
  const state = `${generateRandomToken(24)}.${requestSheets ? 'sheets' : 'login'}`
  appendCookie(
    res,
    serializeCookie(OAUTH_STATE_COOKIE_NAME, state, {
      httpOnly: true,
      sameSite: 'Lax',
      maxAge: 600,
    }),
  )

  const appUrl = (process.env.APP_URL || '').replace(/\/$/, '')
  const scopes = ['openid', 'email', 'profile']
  if (requestSheets) {
    scopes.push('https://www.googleapis.com/auth/drive.file')
  }

  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID || '',
    redirect_uri: `${appUrl}/api/auth/google/callback`,
    response_type: 'code',
    scope: scopes.join(' '),
    state,
    access_type: 'offline',
    prompt: requestSheets ? 'consent' : 'select_account',
  })

  return res.redirect(302, `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`)
}
