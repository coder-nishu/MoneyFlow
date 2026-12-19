import { createHash, randomBytes } from 'node:crypto'
import type { VercelRequest, VercelResponse } from '@vercel/node'
import { and, eq, gt } from 'drizzle-orm'
import { getDb, isDatabaseConfigured } from '../../db/index.js'
import { authSessions, users } from '../../db/schema.js'
import { appendCookie, parseCookies, serializeCookie } from './http.js'

export const SESSION_COOKIE_NAME = 'mf_session'
export const OAUTH_STATE_COOKIE_NAME = 'mf_oauth_state'
const SESSION_MAX_AGE_SEC = 60 * 60 * 24 * 30 // 30 days

export function isAuthConfigured(): boolean {
  return Boolean(
    isDatabaseConfigured() &&
      process.env.GOOGLE_CLIENT_ID &&
      process.env.GOOGLE_CLIENT_SECRET &&
      process.env.AUTH_SECRET &&
      process.env.APP_URL,
  )
}

export function isSheetsConfigured(): boolean {
  return Boolean(
    isAuthConfigured() && process.env.GOOGLE_SHEETS_ENABLED !== 'false',
  )
}

export function hashToken(token: string): string {
  const pepper = process.env.AUTH_SECRET || ''
  return createHash('sha256').update(`${pepper}:${token}`).digest('hex')
}

export function generateRandomToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url')
}

export interface AuthSession {
  sessionId: string
  userId: string
  email: string
  name: string
  avatarUrl: string | null
}

export async function createSession(
  res: VercelResponse,
  userId: string,
): Promise<string> {
  const db = getDb()
  const rawToken = generateRandomToken(32)
  const tokenHash = hashToken(rawToken)
  const sessionId = crypto.randomUUID()
  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE_SEC * 1000)

  await db.insert(authSessions).values({
    id: sessionId,
    userId,
    tokenHash,
    expiresAt,
  })

  appendCookie(
    res,
    serializeCookie(SESSION_COOKIE_NAME, rawToken, {
      httpOnly: true,
      sameSite: 'Lax',
      maxAge: SESSION_MAX_AGE_SEC,
    }),
  )
  return sessionId
}

export async function getSession(req: VercelRequest): Promise<AuthSession | null> {
  if (!isDatabaseConfigured()) return null
  const cookies = parseCookies(req)
  const rawToken = cookies[SESSION_COOKIE_NAME]
  if (!rawToken) return null

  const tokenHash = hashToken(rawToken)
  const db = getDb()
  const rows = await db
    .select({
      sessionId: authSessions.id,
      userId: users.id,
      email: users.email,
      name: users.name,
      avatarUrl: users.avatarUrl,
    })
    .from(authSessions)
    .innerJoin(users, eq(authSessions.userId, users.id))
    .where(and(eq(authSessions.tokenHash, tokenHash), gt(authSessions.expiresAt, new Date())))
    .limit(1)

  return rows[0] ?? null
}

export async function revokeSession(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (isDatabaseConfigured()) {
    const cookies = parseCookies(req)
    const rawToken = cookies[SESSION_COOKIE_NAME]
    if (rawToken) {
      const db = getDb()
      await db.delete(authSessions).where(eq(authSessions.tokenHash, hashToken(rawToken)))
    }
  }
  appendCookie(
    res,
    serializeCookie(SESSION_COOKIE_NAME, '', {
      httpOnly: true,
      sameSite: 'Lax',
      maxAge: 0,
    }),
  )
}
