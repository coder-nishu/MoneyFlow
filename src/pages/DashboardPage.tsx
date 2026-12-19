import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  CalendarClock,
  Check,
  HandCoins,
  PiggyBank,
  Plus,
  Sparkles,
  Trash2,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { GoogleIcon } from '../components/GoogleIcon'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  HelpTip,
  ProgressBar,
} from '../components/ui'
import {
  computeCashFlowSummary,
  computeCategorySpending,
  computeLoanBalance,
} from '../lib/ledger'
import { formatMoney, percentOf } from '../lib/money'
import {
  addDaysToKey,
  formatShortDate,
  getMonthKey,
  getMonthRange,
  getWeekStartKey,
} from '../lib/utils'
import { useMoneyFlow } from '../store/MoneyFlowContext'

type DateFilter = 'today' | 'week' | 'month' | 'year'

export function DashboardPage() {
  const {
    dataset,
    authUser,
    health,
    t,
    todayKey,
    accountBalances,
    netWorth,
    forecast,
    isDemoData,
    setQuickEntryOpen,
    confirmOccurrence,
    skipOccurrence,
    loadSampleData,
    resetAllData,
  } = useMoneyFlow()

  const [filter, setFilter] = useState<DateFilter>('month')

  const fmt = (minor: number, opts?: { compact?: boolean; signed?: boolean }) =>
    formatMoney(minor, {
      currency: dataset.preferences.currency,
      locale: dataset.preferences.language,
      hide: dataset.preferences.hideBalances,
      ...opts,
    })

  const range = useMemo(() => {
    switch (filter) {
      case 'today':
        return { start: todayKey, end: todayKey }
      case 'week':
        return { start: getWeekStartKey(todayKey, 1), end: todayKey }
      case 'month':
        return getMonthRange(getMonthKey(todayKey))
      case 'year':
        return { start: `${todayKey.slice(0, 4)}-01-01`, end: `${todayKey.slice(0, 4)}-12-31` }
    }
  }, [filter, todayKey])

  const filteredTxs = useMemo(
    () =>
      dataset.transactions.filter(
        (tx) => !tx.deletedAt && tx.dateKey >= range.start && tx.dateKey <= range.end,
      ),
    [dataset.transactions, range],
  )

  const cashFlow = useMemo(() => computeCashFlowSummary(filteredTxs), [filteredTxs])

  const monthKey = getMonthKey(todayKey)
  const monthTxs = useMemo(
    () => dataset.transactions.filter((tx) => !tx.deletedAt && getMonthKey(tx.dateKey) === monthKey),
    [dataset.transactions, monthKey],
  )
  const monthSpending = useMemo(() => computeCategorySpending(monthTxs), [monthTxs])

  const catMap = useMemo(
    () => new Map(dataset.categories.map((c) => [c.id, c])),
    [dataset.categories],
  )
  const accMap = useMemo(
    () => new Map(dataset.accounts.map((a) => [a.id, a])),
    [dataset.accounts],
  )
  const ruleMap = useMemo(
    () => new Map(dataset.recurringRules.map((r) => [r.id, r])),
    [dataset.recurringRules],
  )

  // Spending by category donut data
  const categoryData = useMemo(() => {
    const map = computeCategorySpending(filteredTxs)
    const total = Array.from(map.values()).reduce((s, v) => s + v, 0)
    return Array.from(map.entries())
      .map(([catId, minor]) => ({
        name: catMap.get(catId)?.name ?? 'Other',
        minor,
        value: Math.round(minor / 100),
        pct: percentOf(minor, total),
        color: catMap.get(catId)?.color ?? '#64748b',
      }))
      .filter((d) => d.minor > 0)
      .sort((a, b) => b.minor - a.minor)
      .slice(0, 6)
  }, [filteredTxs, catMap])

  // Last 6 months Income vs Expenses bar data
  const monthlyBarData = useMemo(() => {
    const buckets = new Map<string, { income: number; expense: number }>()
    for (let i = 5; i >= 0; i -= 1) {
      const mk = getMonthKey(addDaysToKey(todayKey, -i * 30))
      buckets.set(mk, { income: 0, expense: 0 })
    }
    for (const [mk] of buckets) {
      const txs = dataset.transactions.filter((tx) => !tx.deletedAt && getMonthKey(tx.dateKey) === mk)
      const s = computeCashFlowSummary(txs)
      buckets.set(mk, {
        income: Math.round(s.incomeMinor / 100),
        expense: Math.round(s.expenseMinor / 100),
      })
    }
    return Array.from(buckets.entries()).map(([mk, val]) => ({
      month: mk.slice(5),
      Income: val.income,
      Expense: val.expense,
    }))
  }, [dataset.transactions, todayKey])

  // Balance forecast area chart (next 30 days)
  const forecastChartData = useMemo(
    () =>
      forecast.dailySeries.slice(0, 30).map((pt) => ({
        date: pt.dateKey.slice(5),
        Balance: Math.round(pt.projectedBalanceMinor / 100),
      })),
    [forecast.dailySeries],
  )

  // Active accounts with share bar
  const activeAccounts = useMemo(
    () => dataset.accounts.filter((a) => !a.archived),
    [dataset.accounts],
  )
  const maxAccountAbs = useMemo(
    () => Math.max(1, ...activeAccounts.map((a) => Math.abs(accountBalances.get(a.id) ?? 0))),
    [activeAccounts, accountBalances],
  )

  // Top budgets progress
  const activeBudgets = useMemo(
    () => dataset.budgets.filter((b) => b.active && b.period === 'monthly').slice(0, 3),
    [dataset.budgets],
  )

  // Savings progress
  const savingsStats = useMemo(() => {
    const target = dataset.savingsGoals.reduce((s, g) => s + g.targetMinor, 0)
    const allocated = dataset.goalAllocations.reduce((s, a) => s + a.amountMinor, 0)
    return { target, allocated, pct: percentOf(allocated, target) }
  }, [dataset.savingsGoals, dataset.goalAllocations])

  // Pending confirmations & overdue loans
  const pendingOccs = useMemo(
    () =>
      dataset.recurringOccurrences
        .filter((o) => o.status === 'pending')
        .sort((a, b) => a.occurrenceDate.localeCompare(b.occurrenceDate))
        .slice(0, 3),
    [dataset.recurringOccurrences],
  )
  const overdueLoansCount = useMemo(
    () =>
      dataset.loans.filter(
        (l) =>
          l.dueDate &&
          l.dueDate < todayKey &&
          l.status !== 'settled' &&
          l.status !== 'cancelled' &&
          computeLoanBalance(l, dataset.loanRepayments).outstandingMinor > 0,
      ).length,
    [dataset.loans, dataset.loanRepayments, todayKey],
  )

  const recentTxs = useMemo(
    () =>
      [...dataset.transactions]
        .filter((tx) => !tx.deletedAt)
        .sort((a, b) => b.dateKey.localeCompare(a.dateKey) || b.createdAt.localeCompare(a.createdAt))
        .slice(0, 6),
    [dataset.transactions],
  )

  const isEmpty = activeAccounts.length === 0

  return (
    <div className="animate-fade-in space-y-5">
      {/* Compact Setup / Demo Strip (never replaces the dashboard!) */}
      {isEmpty && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-teal-200/80 bg-teal-50/70 px-4 py-3 text-xs dark:border-teal-900/50 dark:bg-teal-950/30">
          <div className="flex items-center gap-2 text-teal-900 dark:text-teal-200">
            <Wallet className="h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400" />
            <span>
              <strong>No data yet.</strong> Add your real accounts or load sample data to preview every chart.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!authUser && health?.authConfigured && (
              <a href="/api/auth/google">
                <Button variant="outline" size="sm" className="h-8 gap-1.5 bg-white text-xs dark:bg-slate-900">
                  <GoogleIcon className="h-3.5 w-3.5" /> Sign in
                </Button>
              </a>
            )}
            <Link to="/onboarding">
              <Button size="sm" className="h-8 text-xs">
                Setup Wizard
              </Button>
            </Link>
            <Button variant="outline" size="sm" className="h-8 bg-white text-xs dark:bg-slate-900" onClick={() => void loadSampleData()}>
              <Sparkles className="h-3.5 w-3.5 text-amber-500" /> Load Demo Data
            </Button>
          </div>
        </div>
      )}

      {isDemoData && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200/80 bg-amber-50/70 px-4 py-2 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
          <span className="flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-amber-600" />
            <strong>Demo Mode:</strong> Showing sample data.
          </span>
          <Button
            variant="outline"
            size="sm"
            className="h-7 border-amber-300 bg-white px-2.5 text-[11px] dark:border-amber-800 dark:bg-slate-900"
            onClick={() => void resetAllData()}
          >
            <Trash2 className="h-3 w-3" /> Clear Demo
          </Button>
        </div>
      )}

      {/* Header + Simple Date Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">{t.nav.dashboard}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {formatShortDate(todayKey, dataset.preferences.language)} · Payday in{' '}
            <strong>{forecast.daysUntilSalary}d</strong> ({formatShortDate(forecast.nextSalaryDate)})
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800/80">
            {(['today', 'week', 'month', 'year'] as DateFilter[]).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium capitalize transition ${
                  filter === f
                    ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
          <Button size="sm" className="hidden sm:inline-flex" onClick={() => setQuickEntryOpen(true)}>
            <Plus className="h-3.5 w-3.5" /> Add
          </Button>
        </div>
      </div>

      {/* Action Strip (only shown when something needs attention) */}
      {(pendingOccs.length > 0 || overdueLoansCount > 0 || forecast.shortageDate) && (
        <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/50 p-3 text-xs dark:border-amber-900/50 dark:bg-amber-950/20">
          {forecast.shortageDate && (
            <div className="flex items-center justify-between gap-2 text-rose-700 dark:text-rose-300">
              <span className="flex items-center gap-1.5 font-medium">
                <AlertTriangle className="h-3.5 w-3.5" />
                Projected negative balance on {forecast.shortageDate}
              </span>
              <Link to="/forecast" className="font-semibold underline">View Forecast</Link>
            </div>
          )}
          {overdueLoansCount > 0 && (
            <div className="flex items-center justify-between gap-2 text-amber-800 dark:text-amber-300">
              <span className="font-medium">{overdueLoansCount} overdue loan(s)</span>
              <Link to="/loans" className="font-semibold underline">Review Loans</Link>
            </div>
          )}
          {pendingOccs.map((occ) => {
            const rule = ruleMap.get(occ.ruleId)
            if (!rule) return null
            return (
              <div
                key={occ.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 shadow-2xs dark:bg-slate-900"
              >
                <div className="flex items-center gap-2">
                  <CalendarClock className="h-3.5 w-3.5 text-amber-600" />
                  <span className="font-medium">{rule.title}</span>
                  <span className="text-slate-400">{occ.occurrenceDate}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold tabular-nums">{fmt(occ.amountMinor)}</span>
                  <Button size="sm" className="h-6 px-2 text-[11px]" onClick={() => void confirmOccurrence(occ.id)}>
                    <Check className="h-3 w-3" /> Confirm
                  </Button>
                  <Button variant="ghost" size="sm" className="h-6 px-2 text-[11px]" onClick={() => void skipOccurrence(occ.id)}>
                    <X className="h-3 w-3" /> Skip
                  </Button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Row 1: 4 Simple KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="flex items-center gap-1">
                {t.availableBalance}
                <HelpTip text={t.help.balance} />
              </span>
              <Wallet className="h-4 w-4 text-teal-600" />
            </div>
            <p className="mt-1.5 text-xl font-bold tracking-tight tabular-nums sm:text-2xl">
              {fmt(netWorth.availableLiquidMinor)}
            </p>
            <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500 tabular-nums">
              {t.netWorth}: {fmt(netWorth.netWorthMinor)}
              <HelpTip text={t.help.netWorth} />
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="capitalize">{filter} Income</span>
              <ArrowDownLeft className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="mt-1.5 text-xl font-bold tracking-tight tabular-nums text-emerald-600 sm:text-2xl dark:text-emerald-400">
              {fmt(cashFlow.incomeMinor)}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
              Savings rate: {cashFlow.savingsRatePct}%
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="capitalize">{filter} Expenses</span>
              <ArrowUpRight className="h-4 w-4 text-rose-600" />
            </div>
            <p className="mt-1.5 text-xl font-bold tracking-tight tabular-nums text-rose-600 sm:text-2xl dark:text-rose-400">
              {fmt(cashFlow.expenseMinor)}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
              Net: {fmt(cashFlow.netMinor, { signed: true })}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="flex items-center gap-1">
                {t.safeToSpend}
                <HelpTip text={t.help.safeToday} />
              </span>
              <TrendingUp className="h-4 w-4 text-sky-600" />
            </div>
            <p className="mt-1.5 text-xl font-bold tracking-tight tabular-nums text-teal-700 sm:text-2xl dark:text-teal-400">
              {fmt(forecast.safeToSpendTodayMinor)}
            </p>
            <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500 tabular-nums">
              {t.projectedMonthEnd}: {fmt(forecast.projectedMonthEndBalanceMinor)}
              <HelpTip text={t.help.monthEnd} />
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Row 2: 2 Primary Charts Side-by-Side */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle>Income vs Expenses (6 Months)</CardTitle>
            <Link to="/reports" className="text-xs font-medium text-teal-600 hover:underline">
              Reports
            </Link>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyBarData}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} vertical={false} />
                <XAxis dataKey="month" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis fontSize={11} tickLine={false} axisLine={false} width={48} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Income" fill="#059669" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Expense" fill="#e11d48" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle>Projected Balance (Next 30 Days)</CardTitle>
            <Link to="/forecast" className="text-xs font-medium text-teal-600 hover:underline">
              Forecast
            </Link>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={forecastChartData}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} vertical={false} />
                <XAxis dataKey="date" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis fontSize={11} tickLine={false} axisLine={false} width={52} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="Balance"
                  stroke="#0f766e"
                  fill="#14b8a6"
                  fillOpacity={0.16}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Row 3: Category Breakdown + Accounts Visual Bars */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="capitalize">{filter} Spending by Category</CardTitle>
          </CardHeader>
          <CardContent>
            {categoryData.length === 0 ? (
              <div className="flex h-48 items-center justify-center text-xs text-slate-400">
                No expenses recorded in this period.
              </div>
            ) : (
              <div className="grid items-center gap-4 sm:grid-cols-2">
                <div className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={categoryData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={48}
                        outerRadius={76}
                        paddingAngle={2}
                      >
                        {categoryData.map((entry, idx) => (
                          <Cell key={idx} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-2.5">
                  {categoryData.map((c) => (
                    <div key={c.name} className="space-y-1 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 font-medium truncate">
                          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: c.color }} />
                          {c.name}
                        </span>
                        <span className="tabular-nums text-slate-600 dark:text-slate-300">
                          {fmt(c.minor)} <span className="text-slate-400">({c.pct}%)</span>
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${c.pct}%`, backgroundColor: c.color }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle>Accounts & Wallets</CardTitle>
            <Link to="/accounts" className="text-xs font-medium text-teal-600 hover:underline">
              Manage
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {activeAccounts.length === 0 ? (
              <div className="flex h-48 flex-col items-center justify-center gap-2 text-xs text-slate-400">
                <p>No accounts added yet.</p>
                <Link to="/accounts">
                  <Button variant="outline" size="sm">Add Account</Button>
                </Link>
              </div>
            ) : (
              activeAccounts.map((acc) => {
                const bal = accountBalances.get(acc.id) ?? 0
                const pct = Math.min(100, Math.round((Math.abs(bal) / maxAccountAbs) * 100))
                return (
                  <div key={acc.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2 font-medium text-slate-900 dark:text-slate-100">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: acc.color }} />
                        {acc.name}
                        <span className="text-[10px] capitalize text-slate-400">
                          {acc.type.replace('_', ' ')}
                        </span>
                      </span>
                      <span className={`font-semibold tabular-nums ${bal < 0 ? 'text-rose-600' : ''}`}>
                        {fmt(bal)}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: bal < 0 ? '#e11d48' : acc.color,
                        }}
                      />
                    </div>
                  </div>
                )
              })
            )}
          </CardContent>
        </Card>
      </div>

      {/* Row 4: Budgets & Savings + Loans + Recent Transactions */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Budgets & Savings */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-1.5">
              <PiggyBank className="h-4 w-4 text-teal-600" />
              Budgets & Savings
            </CardTitle>
            <Link to="/budgets" className="text-xs font-medium text-teal-600 hover:underline">
              View all
            </Link>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            {activeBudgets.map((b) => {
              const spent = b.categoryId
                ? (monthSpending.get(b.categoryId) ?? 0)
                : Array.from(monthSpending.values()).reduce((s, v) => s + v, 0)
              const pct = percentOf(spent, b.amountMinor)
              return (
                <div key={b.id} className="space-y-1">
                  <div className="flex justify-between">
                    <span className="font-medium truncate">{b.name}</span>
                    <span className="tabular-nums text-slate-500">
                      {fmt(spent, { compact: true })} / {fmt(b.amountMinor, { compact: true })}
                    </span>
                  </div>
                  <ProgressBar
                    value={pct}
                    colorClass={pct >= 100 ? 'bg-rose-600' : pct >= 80 ? 'bg-amber-500' : 'bg-teal-600'}
                    className="h-1.5"
                  />
                </div>
              )
            })}
            <div className="border-t border-slate-100 pt-2.5 dark:border-slate-800">
              <div className="mb-1 flex justify-between">
                <span className="font-medium text-slate-700 dark:text-slate-300">Savings Goals</span>
                <span className="tabular-nums text-emerald-600 font-semibold">{savingsStats.pct}%</span>
              </div>
              <ProgressBar value={savingsStats.pct} colorClass="bg-emerald-600" className="h-1.5" />
              <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
                {fmt(savingsStats.allocated)} of {fmt(savingsStats.target)}
              </p>
            </div>
          </CardContent>
        </Card>

        {/* People & Loans */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-1.5">
              <HandCoins className="h-4 w-4 text-amber-600" />
              People & Loans
            </CardTitle>
            <Link to="/loans" className="text-xs font-medium text-teal-600 hover:underline">
              Manage
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between rounded-lg bg-emerald-50/70 px-3 py-2.5 dark:bg-emerald-950/25">
              <span className="text-xs font-medium text-emerald-800 dark:text-emerald-300">
                {t.lentOut}
              </span>
              <span className="text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                {fmt(netWorth.lentOutstandingMinor)}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-rose-50/70 px-3 py-2.5 dark:bg-rose-950/25">
              <span className="text-xs font-medium text-rose-800 dark:text-rose-300">
                {t.borrowed}
              </span>
              <span className="text-sm font-bold tabular-nums text-rose-700 dark:text-rose-400">
                {fmt(netWorth.borrowedOutstandingMinor)}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Credit Card Due</span>
              <Badge variant={netWorth.creditCardDebtMinor > 0 ? 'warning' : 'success'}>
                {fmt(netWorth.creditCardDebtMinor)}
              </Badge>
            </div>
          </CardContent>
        </Card>

        {/* Recent Transactions */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle>Recent Transactions</CardTitle>
            <Link to="/transactions" className="text-xs font-medium text-teal-600 hover:underline">
              View all
            </Link>
          </CardHeader>
          <CardContent>
            {recentTxs.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">
                No transactions yet. Press <strong>N</strong> to add one.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {recentTxs.map((tx) => {
                  const cat = tx.categoryId ? catMap.get(tx.categoryId) : undefined
                  const acc = accMap.get(tx.accountId)
                  const isCredit =
                    tx.type === 'income' || tx.type === 'refund' || tx.type === 'loan_repayment_received'
                  const isNeutral = tx.type === 'transfer' || tx.type === 'adjustment'
                  return (
                    <div key={tx.id} className="flex items-center justify-between gap-2 py-2 text-xs">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-900 dark:text-slate-100">
                          {tx.payee || cat?.name || tx.type.replace(/_/g, ' ')}
                        </p>
                        <p className="truncate text-[10px] text-slate-400">
                          {formatShortDate(tx.dateKey)} · {acc?.name ?? 'Account'}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 font-semibold tabular-nums ${
                          isNeutral
                            ? 'text-slate-500'
                            : isCredit
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {isNeutral ? '' : isCredit ? '+' : '-'}
                        {fmt(tx.amountMinor)}
                      </span>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
