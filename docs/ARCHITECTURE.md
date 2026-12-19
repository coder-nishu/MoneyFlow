# MoneyFlow — System Architecture

## Modular Monolith Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                    Browser / Installable PWA                    │
│  React 19 + TypeScript + Tailwind v4 + React Router + Recharts  │
│  TanStack Query  │  React Hook Form + Zod  │  EN / BN i18n      │
│                                                                 │
│  ┌─────────────────────┐   ┌─────────────────────────────────┐  │
│  │  Financial Engine   │   │  Offline Layer (Dexie.js IDB)   │  │
│  │  - money.ts         │   │  - Scoped by userId             │  │
│  │  - ledger.ts        │   │  - Idempotent mutation queue    │  │
│  │  - nlp.ts           │   │  - Auto-sync on reconnect       │  │
│  │  - recurrence.ts    │   │  - Cleared on logout            │  │
│  │  - forecasting.ts   │   └─────────────────────────────────┘  │
│  │  - insights.ts      │                                        │
│  └─────────────────────┘                                        │
└───────────────────────────────┬─────────────────────────────────┘
                                │ HTTPS + HttpOnly Session Cookie
                                ▼
┌─────────────────────────────────────────────────────────────────┐
│                 Vercel Serverless Functions (/api)              │
│  - /api/health        (DB readiness & mode detection)           │
│  - /api/auth/*        (Google OAuth 2.0 + session cookie)       │
│  - /api/sync          (Idempotent batch push/pull)              │
│  - /api/bootstrap     (Full authenticated user snapshot)        │
│  - /api/backup/sheets (One-way Google Sheets REST export)       │
│  - /api/cron/recurrence (Optional daily catch-up with secret)   │
└───────────────────────────────┬─────────────────────────────────┘
                                │ @neondatabase/serverless (pooled)
                                ▼
┌─────────────────────────────────────────────────────────────────┐
│                  Neon PostgreSQL (Free Tier)                    │
│  Drizzle ORM schema (db/schema.ts) · Double-entry ledger        │
└─────────────────────────────────────────────────────────────────┘
```

## Directory Structure
- `db/` — Drizzle schema (`schema.ts`), Neon serverless client (`index.ts`), and seed script (`seed.ts`).
- `api/` — Vercel Serverless Functions and shared server helpers (`api/_lib/`).
- `src/lib/` — Pure TypeScript financial engine, ledger builders, NLP parser, recurrence, forecasting, insights, CSV/JSON utilities, Dexie DB, sync manager, API client, i18n.
- `src/types/` — Shared domain types and Zod validation schemas.
- `src/store/` — App state context (auth/mode, theme, currency privacy toggle, privacy lock, data mutations via Dexie + TanStack Query).
- `src/components/` — Reusable UI primitives (shadcn/ui style), layout shell (sidebar, bottom nav, FAB), quick-entry modal, charts, dialogs.
- `src/pages/` — Route-level views for every module (Dashboard, Accounts, Transactions, Recurring, Calendar, Loans, Budgets, Savings, Forecast, Reports, Settings, Onboarding).
- `public/` — PWA `manifest.webmanifest`, service worker `sw.js`, vector icons.
- `docs/` — Architecture, database, API, financial logic, security, deployment, and testing documentation.
