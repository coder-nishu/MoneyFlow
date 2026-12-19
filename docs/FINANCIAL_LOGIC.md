# MoneyFlow — Financial Logic Specification

## 1. Monetary Arithmetic
- Currency minor unit: `100` (e.g., `৳150.50` = `15050` poisha).
- Parsing user input rounds cleanly at the string/integer boundary; no floating-point accumulation inside sums, budgets, or ledger entries.

## 2. Double-Entry Ledger Rules (`src/lib/ledger.ts`)
| Transaction Type | Debit Leg(s) | Credit Leg(s) | Counts as Income/Expense? |
| --- | --- | --- | --- |
| `income` | Asset Account | `system:income` | Income |
| `expense` | `system:expense` | Asset Account | Expense |
| `transfer` | Destination Account (+ `system:expense` if fee) | Source Account (amount + fee) | Principal: **No**. Fee: **Expense** |
| `loan_given` | `system:loan_receivable` | Asset Account | **No** (principal is an asset transfer) |
| `loan_received` | Asset Account | `system:loan_payable` | **No** (principal creates a liability) |
| `loan_repayment_paid` | `system:loan_payable` (+ `system:interest_expense` if interest/fee) | Asset Account | Principal: **No**. Interest/Fee: **Expense** |
| `loan_repayment_received` | Asset Account | `system:loan_receivable` (+ `system:interest_income` if interest) | Principal: **No**. Interest: **Income** |
| `refund` | Asset Account | `system:expense` | Reduces Expense |
| `adjustment` | Account (or `system:equity`) | `system:equity` (or Account) | **No** (reconciliation/opening balance) |

Invariant checked on every transaction:
`sum(debit entries) === sum(credit entries)` and every entry has `amountMinor > 0`.

## 3. Working Days & Recurrence (`src/lib/recurrence.ts`)
- Evaluates actual calendar days in the user's timezone (`Asia/Dhaka` default) — accurately handles 28/29/30/31-day months and leap years.
- Working days are configurable (default Mon–Fri = `[1, 2, 3, 4, 5]`).
- Exceptions (`holiday`, `vacation`, `sick_leave`, `wfh`, `skip`) suppress an occurrence; `override` replaces its amount for that specific date.
- **Idempotency key**: `rec:{ruleId}:{YYYY-MM-DD}`. Generating occurrences multiple times on open/reconnect never creates duplicates.
- Three modes: `auto` (immediately records ledger transaction), `pending` (creates pending confirmation item), `forecast` (visible in calendar & forecast only).

## 4. Safe-to-Spend & Forecasting (`src/lib/forecasting.ts`)
- **Available Liquid Balance**: Sum of active cash, bank, mobile wallet, debit, and savings accounts (excluding credit card debt, which is shown as liability, and excluding unconfirmed future salary/loan repayments).
- **Remaining Committed Obligations to Payday**: Sum of pending/forecasted bills, recurring office expenses for remaining working days until payday, and due borrowed-loan repayments before next payday.
- **Planned Savings Remainder**: Unallocated portion of monthly savings goal targets (tracked separately so it is never double-counted as an expense).
- **Safe-to-Spend Today**: `max(0, availableBalance - committedObligations - plannedSavings) / max(1, daysUntilPayday)`.
- **Net Worth**: `sum(assetAccounts) - sum(creditCardLiabilities) + outstandingLent - outstandingBorrowed`.

## 5. Natural Language Entry Parser (`src/lib/nlp.ts`)
Local deterministic regex/keyword parser — zero API cost:
- `Lunch 150 cash` -> Expense, ৳150, Food, Cash
- `Rickshaw 60 bKash` -> Expense, ৳60, Transport, bKash
- `Salary 35000 bank` -> Income, ৳35,000, Salary, Bank
- Supports Bengali digits (`০-৯`) and common aliases (`bus`, `uber`, `cng`, `tea`, `coffee`, `rent`, `bill`, `wifi`, `bkash`, `nagad`, `rocket`, `card`).
