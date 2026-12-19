# MoneyFlow — API Specification

All `/api/*` routes run as Vercel Serverless Functions. Except `/api/health`, `/api/auth/google`, `/api/auth/google/callback`, and `/api/cron/recurrence` (bearer `CRON_SECRET`), **every endpoint requires an authenticated, HttpOnly session cookie**.

## Health & Mode
- `GET /api/health` — Returns `{ status, dbConfigured, authConfigured, sheetsConfigured, mode: 'cloud' | 'local-only', serverTime }`. Never leaks credentials.

## Authentication
- `GET /api/auth/google` — Redirects to Google OAuth 2.0 consent screen with PKCE-style random `state` cookie (supports `?sheets=1` to incrementally request `drive.file` scope for backup).
- `GET /api/auth/google/callback` — Verifies `state`, exchanges code for tokens, upserts user & linked Google account, creates server session, sets `HttpOnly; SameSite=Lax; Secure` cookie.
- `GET /api/auth/me` — Returns current authenticated user profile (401 if unauthenticated).
- `POST /api/auth/logout` — Revokes server session and clears cookie.

## Data Sync & Bootstrap
- `GET /api/bootstrap` — Returns the authenticated user's full normalized dataset (accounts, categories, transactions, ledger entries, recurring rules, occurrences, exceptions, contacts, loans, repayments, budgets, savings goals, goal allocations, notifications, preferences, backup runs).
- `POST /api/sync` — Accepts `{ mutations: SyncMutation[] }` validated with Zod. Applies idempotent upserts/deletes inside atomic transactions scoped strictly to `session.userId`. Returns `{ appliedIds, conflicts, serverTime }`.

## Backup
- `POST /api/backup/sheets` — Requires explicit Google Sheets authorization (`drive.file`). Creates or updates a single **MoneyFlow Backup** spreadsheet with tabs: `Accounts`, `Transactions`, `Loans`, `Budgets`, `SavingsGoals`, `RecurringRules`. Records result in `backup_runs`.

## Scheduled Catch-up (Optional)
- `GET /api/cron/recurrence` — Protected by `Authorization: Bearer <CRON_SECRET>`. Safe to call once daily from Vercel Cron (Hobby free tier supports daily cron) or GitHub Actions. Generates idempotent due occurrences across active users.

## Error Format
All errors return JSON: `{ error: string, code: string, details?: unknown }` with appropriate HTTP status codes (`400`, `401`, `403`, `409`, `429`, `500`, `503`).
