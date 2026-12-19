# MoneyFlow — Security Architecture

## Authentication & Sessions
- Google OAuth 2.0 Authorization Code flow with random CSRF `state` cookie (`HttpOnly`, `SameSite=Lax`).
- Session tokens are cryptographically random 32-byte values stored in PostgreSQL as SHA-256 hashes (`auth_sessions.token_hash`).
- Session cookies use `HttpOnly`, `SameSite=Lax`, `Path=/`, and `Secure` in production.

## Authorization & Data Isolation
- Every API route derives `userId` exclusively from the validated server session — never from request body or query params.
- All SQL queries via Drizzle ORM use parameterized bindings and include `eq(table.userId, session.userId)`.
- Composite ownership checks ensure a user cannot reference another user's account, category, loan, or rule ID.

## Input Validation & Hardening
- All API payloads are parsed with Zod schemas before touching the database.
- Strict security headers in `vercel.json` (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`).
- Basic in-memory sliding-window rate limiter helper on sensitive auth/sync endpoints (best-effort per warm isolate).
- Secrets (`DATABASE_URL`, `AUTH_SECRET`, `GOOGLE_CLIENT_SECRET`, `CRON_SECRET`) are server-only and never prefixed with `VITE_`.

## Client & Offline Privacy
- IndexedDB stores are scoped per `userId` and wiped cleanly on sign-out.
- Optional 4–6 digit **App Privacy Lock** hashes the PIN locally using SHA-256 + salt via Web Crypto API.
- Service worker explicitly **never** caches `/api/*` authenticated responses.

## Data Ownership
- Full JSON/CSV export and complete local/cloud account data wipe are available in Settings.
