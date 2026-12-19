# MoneyFlow — Full Project Context

## Overview
- **Name:** MoneyFlow
- **Live URL:** https://moneyflow-nishat.vercel.app
- **What it is:** A free, fast, mobile-first **Personal Finance Management** web app (installable as a **PWA** on Android, iOS, and desktop), built specifically around everyday life in **Bangladesh** (BDT `৳`, `Asia/Dhaka` timezone, bKash/Nagad/Rocket, office commute/food schedule, informal lending/borrowing).
- **Languages:** English (Easy English) + **বাংলা (Bengali)** toggle — includes Bengali digit support (`০-৯`) and small **`i` help tooltips** next to financial terms so non-technical users understand everything easily.
- **Themes & Privacy:** Light / Dark / System theme, balance hide toggle (`H` shortcut / eye icon), and optional **4–6 digit PIN privacy lock** on-device.
- **Try without login:** Anyone can immediately try it in **Local Mode** (browser IndexedDB) or click **Load Demo Data** to explore realistic Bangladesh sample data (no real numbers exposed).

---

## Target Audience
- Salaried professionals in Bangladesh (fixed monthly salary, predictable Mon–Fri weekday transport & food expenses)
- Students and freelancers managing Cash, Bank, bKash, Nagad, Rocket, and cards together
- Everyday users who want a **simple, free, Bangla-friendly** tracker without ads, paid AI subscriptions, or confusing accounting jargon

---

## Core Problems It Solves
1. "Where did my salary go before the end of the month?"
2. "I forget to record daily rickshaw, bus, tea, and lunch expenses."
3. "I mix up my bKash, Cash, Bank, and Credit Card balances."
4. "Friends borrow money or pay for my lunch — I forget who owes whom, and it messes up my spending totals."
5. "I don't know how much money is actually safe to spend today before payday."
6. "I don't have internet sometimes, so finance apps fail to save."

---

## Every Feature & What People Can Do

### 1. Dashboard (Home — Simple & Visual)
- **4 Quick KPI Cards:**
  - **My Money** (total liquid cash/bank/MFS/savings) + **Total Worth** (includes money lent minus credit cards & loans owed)
  - **Income** + Savings Rate %
  - **Expenses** + Net Cash Flow
  - **Safe Today** (daily amount safe to spend until next payday) + **Month-End Estimate**
- **Interactive Charts (Recharts):**
  - **Income vs Expenses** (6-month bar chart)
  - **Projected Balance** (next 30 days area chart)
  - **Spending by Category** (donut chart + percentage bars)
  - **Accounts & Wallets** (visual balance share bars)
- **Snapshot Cards:** Budgets & Savings progress bars, People & Loans summary (`To Receive` vs `To Pay Back` + Credit Card due), and Recent Transactions.
- **Smart Action Strip** *(shows only when needed)*: Pending recurring items (`Confirm` / `Skip`), overdue loans, or projected negative-balance warnings.
- **Date Filters:** `Today`, `Week`, `Month`, `Year`.
- **Smart Insights:** Deterministic explainable warnings (no paid AI API) — spending spikes vs last month, approaching budget limits, overdue loans, negative balance forecasts.

### 2. Accounts & Wallets
- Supports **Cash, Bank accounts, bKash, Nagad, Rocket, Debit cards, Credit cards, Savings/DPS accounts, and Custom accounts**.
- Create, edit, archive/restore, delete, set **Starting Balance**, optional institution & last 4 digits, credit limit, and toggle whether included in **Total Worth**.
- **Move Money (Internal Transfers):** Moving money between your own wallets (e.g., Bank → bKash) does **NOT** inflate income or expenses. Transfer fees are recorded separately as expense.
- **Fix Balance (Reconciliation):** Match your app balance to your real-world bank/wallet statement via a balanced adjustment entry.
- **Double-Entry Engine:** Every balance is strictly derived from integer minor units (`poisha`, `1 BDT = 100 poisha`) — zero floating-point rounding bugs.

### 3. Transactions & 5-Second Quick Entry
- **9 Transaction Types (Easy English labels):**
  - Expense, Income, Move Between Wallets (Transfer), Refund, Gave a Loan, Took a Loan, Paid Back a Loan, Collected a Loan, Fix Balance (`+ / -`).
- **Smart Text Entry (Natural Language — Zero Paid AI):**
  - Type `"Lunch 150 cash"`, `"Rickshaw 60 bKash"`, `"Salary 35000 bank"`, or Bengali `"রিকশা ৬০ বিকাশ"`.
  - Parses type, amount, wallet, category, and description locally with a **Confirmation Preview** before saving.
  - One-tap **Office Presets** (from your configured daily transport/food amounts).
  - Works even if a brand-new user has 0 accounts (1-click **Create Cash Wallet** right inside the modal).
- **Detailed Form:** Amount, wallet, category, date, payee, notes, tags, receipt reference name, office-expense flag, fees, interest, and **Split Transactions** (divide one bill across multiple categories).
- **Transaction Management:** Search, filter by type/account, sort (newest/oldest/highest/lowest), duplicate, edit, delete (**with Undo toast**), pagination, and **CSV import & export** (with duplicate prevention).

### 4. Recurring Income & Office Expenses
- Built specifically for salaried users with predictable weekday costs:
  - Monthly salary (supports Day `1–31`, auto-clamps to `28/29` in February & `30` in 30-day months).
  - **Working Days (Office)** schedule — pick your exact active days (e.g., `Mon–Fri` ON, `Sat–Sun` OFF), or daily, weekly, monthly, yearly.
  - Rent, utility bills, subscriptions, and custom obligations with start & optional end dates.
- **3 Save Modes ("How to save"):**
  1. **Save automatically** (`auto`) — records transactions by itself.
  2. **Ask me first** (`pending`) — creates Confirm/Skip items on Dashboard.
  3. **Plan only (no entry)** (`forecast`) — shows only in Calendar & Forecast.
- **Holiday / Leave / WFH / Overrides:** Add holidays, vacation, sick leave, work-from-home days, skipped rules, or one-time amount overrides so office expenses are skipped/adjusted accurately.
- **Real Working Days:** Automatically counts exact working days per month (handles leap years).
- **Idempotent Catch-Up:** Runs automatically on app open, reconnect, **and immediately when creating/editing a rule** (no page refresh needed, never duplicates entries). Pause/resume/edit/delete anytime.

### 5. People & Loans (ধার ও ঋণ)
- Dedicated contact directory (**People**) with individual summaries (`Owes you` vs `You owe`).
- Separate tracking for **Money I Gave (To Receive)** and **Money I Took (To Pay Back)**.
- Supports multiple loans per person, original **Loan Amount** (without extra), optional **Extra / Interest %**, installment count, start date, due date, and **Overdue** badges.
- **Wallet Toggle:** Option to *"Also update my wallet balance"* — turn **OFF** if someone paid a shop directly for you (like paying for your lunch).
- **Partial & Full Repayments** with separate interest & fee tracking and repayment history.
- **Forgive / Write Off** or **Cancel** remaining balance separately from normal spending.
- **Loan principal never counts as ordinary income or expense.**

### 6. Budgets
- Overall monthly budget, category-specific budgets, and weekly budgets.
- **Essential vs Non-Essential** spending ratio bar.
- Utilization progress bars with customizable alert threshold (default 80%).
- **Carry leftover to next month (Rollover)** option.
- Historical comparison vs last month + automatic **Budget Recommendations** based on actual prior-month spending.

### 7. Savings Goals
- Create goals for **Emergency Fund, Travel, Electronics, Education, Future Purchase, or Custom**.
- Target amount, target date, priority (`high`/`medium`/`low`), color, and planned monthly allocation.
- Contribution & withdrawal history (earmarks money **without double-counting as expenses** or duplicating account balances).

### 8. Financial Forecasting & Affordability Calculator
- Deterministic daily balance projection (next 30–45+ days) factoring in upcoming fixed bills, remaining working-day office expenses, and due borrowed-loan repayments.
- **Conservative Safe-to-Spend Today:** Excludes unconfirmed future salary and uncertain lent-loan repayments.
- **Cash Shortage Warning:** Flags the exact date your projected balance could fall below zero.
- **Purchase Affordability Calculator:** Enter any planned purchase + safety buffer → immediately shows whether it's safe now, new balance, new month-end estimate, new safe-to-spend/day, and if it causes a future shortage.

### 9. Financial Calendar
- Interactive monthly calendar showing daily income/expense totals, payday dot, loan deadlines, holidays/leave, recurring items, and **projected daily balance** on future dates.
- Click any date to inspect recorded transactions/rules or mark it as a **Holiday** in 1 click.

### 10. Reports & Exports
- Custom date range analysis: Income, Expenses, Avg Daily Spending, Savings Rate %, **Office Expenses summary** (Commute vs Food), **Recurring vs Irregular** expenses, Spending by Category bar chart, and Largest Expenses list.
- **CSV Export** and **Printable Report view** (`window.print()` print stylesheet).

### 11. Offline-First Sync, Backup & PWA
- **True Offline-First Architecture:**
  - Saves instantly to **IndexedDB** (Dexie.js) — works completely offline & survives page reloads.
  - When signed in with Google and online, **auto-syncs to Neon PostgreSQL ~0.8s after every change** (no manual button needed!).
  - When offline, queues changes safely; when reloading online, **flushes pending local changes first** before pulling server data (never overwrites unsynced edits!).
  - When internet returns (or tab regains focus), auto-syncs everything cleanly in batches.
  - Deleting an unsynced local transaction automatically cancels its pending upsert so it can never resurrect.
  - Clear header status pill: **Synced** · **Syncing...** · **Offline (saved)** · **N Pending** (tap to retry).
- **Backup & Restore:**
  - **One-way Google Sheets backup** (separate tabs: `Accounts`, `Transactions`, `Loans`, `Budgets`, `SavingsGoals`, `RecurringRules`).
  - **JSON full backup export & validated restore** + **CSV export**.
- **Installable PWA:** Web app manifest + app-shell service worker (never caches sensitive `/api/*` responses).

### 12. Usability, Power Features & Settings
- **Navigation:** Clean grouped desktop sidebar (`Overview`, `Planning`, `More`), **4 + Center `+`** mobile bottom bar, slide-over `More` menu.
- **Command Palette (`⌘K` / `Ctrl+K`):** Jump to any page, trigger Quick Add, toggle theme/balance privacy, load/clear demo data, or search transactions live.
- **Keyboard Shortcuts:** `N` (Quick Add), `⌘K` (Search/Command), `H` (Hide/Show `৳` balances), `Esc` (Close dialogs).
- **First-Time Onboarding Wizard:** 3-step setup for currency, language, opening wallet balances, salary & payday, working days, daily office costs, and first savings goal (never assumes fake amounts).
- **Notifications Popover:** In-app alerts & unread badge.
- **Security & Ownership:** Google OAuth 2.0 + HttpOnly server-side sessions stored as SHA-256 hashes, strict per-user isolation, Zod validation, optional local PIN lock, and 1-click **Clear All Data**.

---

## Tech Stack ($0/month Free Tier)
- **Frontend:** React 19, TypeScript 7, Vite 8, Tailwind CSS v4, React Router, Recharts, Lucide React, Sonner toasts, TanStack Query, React Hook Form + Zod
- **Offline Storage:** IndexedDB via Dexie.js
- **Database:** Neon PostgreSQL (`ap-southeast-1`) + Drizzle ORM (22 tables, integer `poisha` minor units, double-entry ledger)
- **Backend / Hosting:** Vercel Serverless Functions (`/api/*`) + Vercel Cron (daily observability endpoint)
- **Auth & Backup:** Google OAuth 2.0 + Google Sheets REST API (zero heavy SDK bloat)
- **Testing:** Vitest + React Testing Library + `fake-indexeddb` (27 automated tests) + Playwright E2E spec

---

## Current Known Limitations (for Honest Marketing)
- Google OAuth must be **Published** (not in Testing mode) before random strangers can log in with Google. Until then, anyone can use **Local Mode + Demo Data** instantly without signing in.
- Receipt attachment stores a filename/reference only (no paid cloud file storage like S3).
- No paid AI APIs — all parsing, insights, and forecasting are fast, deterministic, and local.
- Some secondary Dashboard card headers stay in English even when toggled to Bangla (core labels, tooltips, navigation, loans, accounts, budgets, and recurring modes are translated).

---

## Recommended Bangla Social Media Demo Video Flow (Screen Recording + Voiceover)
1. **Hook (0–5s):** "মাস শেষ হওয়ার আগেই টাকা শেষ? কোন টাকা কোথায় গেল মনে থাকে না?" — Show Dashboard with **Demo Data** active.
2. **Quick Add (5–12s):** Press **`N`** → type `"Rickshaw 60 bKash"` (or `"রিকশা ৬০ বিকাশ"`) → show live preview → click **Confirm & Save**.
3. **Recurring Office Rule (12–20s):** Open **Recurring** → show `Salary` (1st of month) + `Daily office travel` (`Mon–Fri` ON, `Sat–Sun` OFF) + **Add Holiday / Leave**.
4. **People & Loans (20–28s):** Open **Loans** → show `To Receive` vs `To Pay Back`, partial repayment, and tapping the **`i` help tip**.
5. **Forecast & Affordability (28–36s):** Open **Forecast** → test the **Purchase Affordability Calculator**.
6. **Bangla + Dark Mode + Offline Sync (36–43s):** Toggle **`বাং`** and **Dark Mode** → show green **`Synced`** pill.
7. **CTA (43–48s):** "একদম ফ্রি — লগইন ছাড়াই Demo Data দিয়ে এখনই ট্রাই করুন: **moneyflow-nishat.vercel.app**"
