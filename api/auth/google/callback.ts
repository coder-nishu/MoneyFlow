import type { VercelRequest, VercelResponse } from '@vercel/node'
import { and, eq } from 'drizzle-orm'
import { getDb } from '../../../db/index.js'
import { authAccounts, userPreferences, users } from '../../../db/schema.js'
import {
  createSession,
  isAuthConfigured,
  OAUTH_STATE_COOKIE_NAME,
} from '../../_lib/auth.js'
import { appendCookie, parseCookies, sendError, serializeCookie } from '../../_lib/http.js'

interface GoogleTokenResponse {
  access_token: string
  refresh_token?: string
  expires_in: number
  scope: string
}

interface GoogleUserInfo {
  sub: string
  email: string
  email_verified?: boolean
  name?: string
  picture?: string
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    return sendError(res, 405, 'METHOD_NOT_ALLOWED', 'Only GET is allowed')
  }
  if (!isAuthConfigured()) {
    return sendError(res, 503, 'AUTH_NOT_CONFIGURED', 'Auth is not configured')
  }

  const appUrl = (process.env.APP_URL || '').replace(/\/$/, '')
  const code = typeof req.query.code === 'string' ? req.query.code : ''
  const state = typeof req.query.state === 'string' ? req.query.state : ''
  const cookies = parseCookies(req)
  const expectedState = cookies[OAUTH_STATE_COOKIE_NAME]

  // Clear state cookie immediately
  appendCookie(
    res,
    serializeCookie(OAUTH_STATE_COOKIE_NAME, '', { httpOnly: true, maxAge: 0 }),
  )

  if (!code || !state || !expectedState || state !== expectedState) {
    return res.redirect(302, `${appUrl}/?auth_error=invalid_state`)
  }

  try {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID || '',
        client_secret: process.env.GOOGLE_CLIENT_SECRET || '',
        redirect_uri: `${appUrl}/api/auth/google/callback`,
        grant_type: 'authorization_code',
      }),
    })
    if (!tokenRes.ok) {
      return res.redirect(302, `${appUrl}/?auth_error=token_exchange_failed`)
    }
    const tokens = (await tokenRes.json()) as GoogleTokenResponse

    const profileRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    })
    if (!profileRes.ok) {
      return res.redirect(302, `${appUrl}/?auth_error=profile_fetch_failed`)
    }
    const profile = (await profileRes.json()) as GoogleUserInfo
    if (!profile.email || !profile.sub) {
      return res.redirect(302, `${appUrl}/?auth_error=missing_email`)
    }

    const db = getDb()
    const existingAccount = await db
      .select()
      .from(authAccounts)
      .where(
        and(
          eq(authAccounts.provider, 'google'),
          eq(authAccounts.providerAccountId, profile.sub),
        ),
      )
      .limit(1)

    let userId: string
    if (existingAccount[0]) {
      userId = existingAccount[0].userId
      await db
        .update(authAccounts)
        .set({
          accessToken: tokens.access_token,
          refreshToken: tokens.refresh_token ?? existingAccount[0].refreshToken,
          scope: tokens.scope,
          expiresAt: new Date(Date.now() + tokens.expires_in * 1000),
          updatedAt: new Date(),
        })
        .where(eq(authAccounts.id, existingAccount[0].id))
    } else {
      const existingUser = await db
        .select()
        .from(users)
        .where(eq(users.email, profile.email))
        .limit(1)

      if (existingUser[0]) {
        userId = existingUser[0].id
      } else {
        userId = crypto.randomUUID()
        await db.insert(users).values({
          id: userId,
          email: profile.email,
          name: profile.name || profile.email.split('@')[0],
          avatarUrl: profile.picture ?? null,
        })
        await db.insert(userPreferences).values({ userId }).onConflictDoNothing()
      }

      await db.insert(authAccounts).values({
        id: crypto.randomUUID(),
        userId,
        provider: 'google',
        providerAccountId: profile.sub,
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token ?? null,
        scope: tokens.scope,
        expiresAt: new Date(Date.now() + tokens.expires_in * 1000),
      })
    }

    await createSession(res, userId)
    const isSheets = state.endsWith('.sheets')
    return res.redirect(302, isSheets ? `${appUrl}/settings?sheets=connected` : `${appUrl}/`)
  } catch {
    return res.redirect(302, `${appUrl}/?auth_error=oauth_error`)
  }
}
