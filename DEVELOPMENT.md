# MoneyFlow — Development Log

## Status Overview

Building **MoneyFlow**, a production-ready, offline-first personal finance management application inside the existing Vite + React 19 + TypeScript + Tailwind CSS v4 project.

**Architecture**: Modular monolith, double-entry ledger (integer poisha minor units), Neon PostgreSQL + Drizzle ORM + Vercel Serverless Functions, Google OAuth 2.0 with signed HttpOnly session cookies, Dexie.js IndexedDB offline storage + idempotent sync queue, PWA shell, Google Sheets one-way backup.

## Phase Progress

- [x] Phase 1: Inspect existing project structure, dependencies, and TypeScript/oxlint configuration.
- [x] Phase 2: Architecture & documentation (`docs/`, `DEVELOPMENT.md`, `README.md`, `.env.example`).
- [x] Phase 3: Database schema (Drizzle ORM for Neon PostgreSQL), auth, and Vercel serverless API endpoints.
- [x] Phase 4: Shared financial engine (money math, double-entry ledger, NLP quick-entry parser, recurrence engine with catch-up & exceptions, forecasting, insights, i18n EN/BN).
- [x] Phase 5: Offline storage (Dexie.js), idempotent sync queue, and React Query data layer.
- [x] Phase 6: Responsive app layout (desktop sidebar, mobile bottom nav, FAB quick-add, themes, keyboard shortcuts, privacy lock).
- [x] Phase 7: Accounts, Transactions (CRUD, split, CSV import/export, search/filter/sort), Quick Entry (natural language + presets).
- [x] Phase 8: Dashboard & Smart Insights (date filters, charts, safe-to-spend, days until payday, net worth, warnings).
- [x] Phase 9: Recurring Income & Expenses (salary, Mon–Fri office expenses, exceptions, 3 modes, catch-up) & Financial Calendar.
- [x] Phase 10: People & Loans (lent/borrowed, partial/full repayments, interest, fees, write-offs, overdue tracking).
- [x] Phase 11: Budgets (overall, category, weekly, rollover, recommendations), Savings Goals, and Forecasting (purchase affordability calculator).
- [x] Phase 12: Reports (interactive charts, CSV export, print view), Google Sheets Backup/Restore, Notifications, Settings & Onboarding Wizard.
- [x] Phase 13: PWA manifest, icons, service worker, offline shell.
- [x] Phase 14: Comprehensive Vitest unit/integration tests, Playwright E2E spec, lint, type-check, and production build.

## Key Design Decisions

1. **Integer minor units (`poisha`)**: All monetary amounts are stored as integer minor units (`1 BDT = 100 poisha`) to eliminate floating-point rounding bugs.
2. **Double-entry internal ledger**: Every transaction generates balanced `debit` and `credit` ledger entries (`sum(debits) === sum(credits)`). Account balances are derived from ledger entries, never mutated blindly.
3. **Strict classification**:
   - Internal transfers never inflate income/expenses; transfer fees are recorded separately as expense.
   - Loan principal never counts as ordinary income/expense; interest, fees, and write-offs are tracked separately.
   - Savings goal allocations never double-count as expenses or duplicate account balances.
4. **Dual-mode transparency**: Works immediately in local offline-first IndexedDB mode when Neon/Vercel env vars are absent, and switches seamlessly to authenticated Neon PostgreSQL cloud sync when deployed with env vars. Clearly labeled in the UI.
5. **Free-tier friendly ($0/month)**: No paid AI APIs (local deterministic NLP & insights), no keep-alive pings to Neon (catch-up processing on open/reconnect), raw REST `fetch` for Google OAuth & Sheets instead of heavy SDK bundles.
6. **TypeScript 7 compatibility**: Follows `erasableSyntaxOnly: true` (union types & `as const` objects instead of `enum`) and `verbatimModuleSyntax: true` (`import type`).

## Remaining / External Setup Required by User

- Create a free **Neon PostgreSQL** project and set `DATABASE_URL` and `DATABASE_URL_UNPOOLED`.
- Create a **Google Cloud OAuth 2.0 Client ID** (with redirect URI `https://<your-domain>/api/auth/google/callback` and Google Sheets API enabled for optional backup).
- Deploy to **Vercel** and add the environment variables listed in `.env.example`.
- Run `npm run db:push` (or `npm run db:migrate`) against Neon to apply the Drizzle schema.
