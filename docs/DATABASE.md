# MoneyFlow — Database Schema (Neon PostgreSQL + Drizzle ORM)

All monetary amounts are stored as **BIGINT/INTEGER minor units (`poisha`)**: `1 BDT = 100 poisha`. No floating-point columns are used for money.

## Tables (`db/schema.ts`)

| Table | Purpose | Key Constraints / Indexes |
| --- | --- | --- |
| `users` | Authenticated user accounts | `id` PK, `email` unique |
| `user_preferences` | Currency, locale, timezone, salary, working days, theme, privacy lock hash | `user_id` PK/FK |
| `auth_sessions` | Server-side revocable sessions | `token_hash` unique, `user_id` FK, `expires_at` index |
| `auth_accounts` | OAuth provider link (Google `sub`, encrypted refresh token for optional Sheets) | `(provider, provider_account_id)` unique |
| `financial_accounts` | Cash, Bank, bKash, Nagad, Rocket, Debit, Credit, Savings, Custom | `id` PK, `(user_id, name)` index |
| `categories` | Income/expense categories with essential flag & parent subcategory | `id` PK, `user_id` FK |
| `tags` | User-defined transaction tags | `(user_id, name)` unique |
| `transactions` | High-level financial events (income, expense, transfer, loan, refund, adjustment) | `(user_id, idempotency_key)` unique, `(user_id, occurred_at)` index |
| `ledger_entries` | Immutable balanced double-entry debit/credit legs (`amount_minor > 0`) | `(transaction_id)` index, `(account_id)` index |
| `recurring_rules` | Salary, Mon–Fri office expenses, bills, subscriptions, 3 modes | `(user_id, active)` index |
| `recurring_occurrences` | Materialized or pending instances of recurring rules | `(rule_id, occurrence_date)` unique (idempotency!) |
| `calendar_exceptions` | Holidays, vacations, sick leave, WFH, skipped days, overrides | `(user_id, exception_date, rule_id)` index |
| `contacts` | People for lending/borrowing | `id` PK, `user_id` FK |
| `loans` | Principal, interest, due date, direction (`lent`/`borrowed`), status | `(user_id, status)` index |
| `loan_repayments` | Partial/full repayments, interest/fee portions, transaction reference | `loan_id` FK |
| `budgets` | Monthly/weekly overall or category budgets with rollover flag | `(user_id, period, category_id)` index |
| `savings_goals` | Target, target date, priority, auto-allocation | `user_id` FK |
| `goal_allocations` | Contributions / withdrawals linked to goals | `goal_id` FK |
| `attachments` | Receipt metadata (optional external URL / local data ref) | `transaction_id` FK |
| `notifications` | In-app alerts & read status | `(user_id, created_at)` index |
| `backup_runs` | History of Google Sheets / JSON / CSV backups & restores | `(user_id, started_at)` index |
| `audit_logs` | Security-relevant & financial mutation audit trail | `(user_id, created_at)` index |

## Double-Entry Account Conventions
Account balances for asset accounts are computed as `SUM(debit) - SUM(credit)` on `ledger_entries` linked to that account (and inverted for credit card liabilities: `credit - debit` owed, or signed net asset position so net worth = sum of all asset/liability account balances + net loans receivable − payable).

Every transaction records balanced `debit` and `credit` legs across user accounts and internal nominal accounts (`system:income`, `system:expense`, `system:equity`, `system:loan_receivable`, `system:loan_payable`, `system:interest_income`, `system:interest_expense`, `system:write_off`).

## Migrations
```bash
npm run db:generate   # Generate SQL migration files into drizzle/
npm run db:push       # Push schema directly to Neon PostgreSQL
npm run db:seed       # Optional development seed (never runs in prod)
```
