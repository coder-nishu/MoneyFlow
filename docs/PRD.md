# MoneyFlow — Product Requirements Document (PRD)

## 1. Vision & Purpose
MoneyFlow is a fast, minimal, privacy-first personal finance manager tailored for salaried professionals in Bangladesh (default BDT ৳, `Asia/Dhaka` timezone, Mon–Fri office schedule, Bengali optional language), designed to operate at **$0/month** on free-tier infrastructure.

## 2. Target User & Everyday Workflow
- Fixed monthly salary arriving on a configurable payday.
- Predictable Mon–Fri office transportation and food expenses with holidays, leave, WFH, and one-time overrides.
- Multiple wallets: Cash, Bank, bKash, Nagad, Rocket, Debit/Credit cards, Savings, Custom.
- Frequent informal lending & borrowing with friends/family (partial repayments, due dates, write-offs).
- Fast <5-second expense entry on mobile (including natural language like `Lunch 150 cash` or `Rickshaw 60 bKash`).

## 3. Core Functional Modules
1. **Dashboard**: Balances, today/week/month/year KPIs, safe-to-spend, days until payday, upcoming bills, net worth, loans summary, savings progress, charts, insights, date filters.
2. **Accounts & Wallets**: Create/edit/archive/reconcile, opening balance, transfers (separate fees), ledger-derived balances.
3. **Transactions**: Income, Expense, Transfer, Loan given/received/repayment, Refund, Balance adjustment; splits, tags, payee, receipt attachment metadata, CSV import/export, NLP quick entry.
4. **Recurring Engine**: Auto-record / pending confirmation / forecast-only modes; actual working-day calculation per month; calendar exceptions; idempotent catch-up on app open/reconnect.
5. **People & Loans**: Contacts, multiple loans, principal vs interest/fees/write-offs, partial/full repayments, installments, overdue tracking.
6. **Budgets**: Overall, category, weekly, essential vs non-essential, optional rollover, historical comparison, recommendations.
7. **Savings Goals**: Target, current allocated, priority, contributions, automatic monthly allocations without double-counting expenses.
8. **Forecasting**: Deterministic daily balance projection to month-end and next payday, safe-to-spend, shortage alerts, purchase affordability calculator.
9. **Reports & Calendar**: Interactive Recharts views, CSV export, printable reports, daily financial calendar with projected balances.
10. **Backup, Notifications, Settings, Onboarding & PWA**: One-way Google Sheets backup, JSON/CSV backup & idempotent restore, in-app + optional browser notifications, first-time onboarding wizard, English/Bengali, light/dark/system themes, PIN privacy lock, installable offline PWA.

## 4. Non-Functional Requirements
- Integer minor-unit math (poisha) — zero floating-point drift.
- Strict user isolation and server-side validation for every API mutation.
- Graceful recovery after Neon PostgreSQL compute suspension.
- WCAG-accessible controls, responsive mobile-first layout, keyboard shortcuts on desktop.
