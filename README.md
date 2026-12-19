# MoneyFlow — Personal Finance Management

A production-ready, offline-first personal finance application built with **React 19, TypeScript, Tailwind CSS v4, Recharts, Dexie.js, Drizzle ORM, Neon PostgreSQL, and Vercel Serverless Functions**.

Designed for everyday personal use at **$0/month** on free-tier infrastructure, tailored with **BDT (৳)** currency, **Asia/Dhaka** timezone, **Mon–Fri office schedule**, and optional **Bengali (বাংলা)** localization.

## Features

- **Double-Entry Financial Ledger**: All monetary amounts stored as integer minor units (`poisha`). Every transaction creates balanced debit/credit entries; account balances are strictly derived.
- **Dashboard & Smart Insights**: Available balance, today/week/month/year income & expenses, safe-to-spend today, days until payday, net worth, loans summary, savings progress, spending charts, projected month-end balance, and deterministic explainable insights.
- **Accounts & Wallets**: Cash, Bank, bKash, Nagad, Rocket, Debit/Credit cards, Savings, and custom accounts with reconciliation and transfers (separate fee tracking).
- **Transactions & Quick Entry**: All 9 transaction types, split transactions, search/filter/sort, pagination, CSV import/export, and local natural language parsing (`Lunch 150 cash`, `Rickshaw 60 bKash`, `Salary 35000 bank`).
- **Recurring Salary & Office Expenses**: Actual working-day calculation per month (leap-year & timezone safe), 3 modes (`auto`, `pending`, `forecast`), holiday/vacation/sick/WFH exceptions, one-time overrides, and idempotent catch-up processing.
- **People & Loans**: Lending & borrowing, partial/full repayments, interest/fees/write-offs separated from principal, due dates, overdue status, and per-contact summaries.
- **Budgets & Savings Goals**: Overall, category, and weekly budgets with rollover and recommendations; savings goals with auto-allocation without double-counting expenses.
- **Deterministic Forecasting**: Daily balance projections to month-end and next payday, shortage warnings, and a purchase affordability calculator.
- **Reports & Calendar**: Interactive charts, CSV export, printable reports, and clickable financial calendar with projected daily balances.
- **Offline-First PWA**: Installable web app, service worker shell, Dexie.js IndexedDB persistence, idempotent sync queue, online/offline and pending-sync indicators.
- **Security & Backup**: Google OAuth 2.0 + server-side HttpOnly sessions, strict user data isolation, optional PIN privacy lock, one-way Google Sheets backup, and validated JSON/CSV export & restore.

## Quick Start (Local Mode)

```bash
npm install
npm run dev
```

When Neon PostgreSQL and Google OAuth environment variables are not configured, MoneyFlow transparently runs in **Local Mode** backed by IndexedDB (Dexie.js) so every feature works immediately with zero external setup.

## Cloud Deployment (Neon + Vercel + Google OAuth)

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) and [.env.example](.env.example).

## Scripts

```bash
npm run dev         # Start Vite dev server
npm run build       # Type-check & build for production
npm run lint        # Run oxlint
npm test            # Run Vitest test suite
npm run db:generate # Generate Drizzle SQL migrations
npm run db:push     # Push schema to Neon PostgreSQL
```

## Documentation

- [DEVELOPMENT.md](DEVELOPMENT.md)
- [docs/PRD.md](docs/PRD.md)
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- [docs/DATABASE.md](docs/DATABASE.md)
- [docs/API.md](docs/API.md)
- [docs/FINANCIAL_LOGIC.md](docs/FINANCIAL_LOGIC.md)
- [docs/SECURITY.md](docs/SECURITY.md)
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)
- [docs/TESTING.md](docs/TESTING.md)
