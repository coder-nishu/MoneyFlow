import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  CalendarClock,
  Check,
  HandCoins,
  Info,
  PiggyBank,
  Plus,
  Sparkles,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  ProgressBar,
} from '../components/ui'
import { WelcomeScreen } from '../components/WelcomeScreen'
import {
  computeCashFlowSummary,
  computeCategorySpending,
  computeLoanBalance,
} from '../lib/ledger'
import { formatMoney } from '../lib/money'
import {
  addDaysToKey,
  formatShortDate,
  getMonthKey,
  getMonthRange,
  getWeekStartKey,
} from '../lib/utils'
import { useMoneyFlow } from '../store/MoneyFlowContext'

type DateFilter = 'today' | 'yesterday' | 'week' | 'month' | 'year' | 'custom'

export function DashboardPage() {
  const {
    dataset,
    t,
    todayKey,
    accountBalances,
    netWorth,
    forecast,
    insights,
    isDemoData,
    setQuickEntryOpen,
    confirmOccurrence,
    skipOccurrence,
    resetAllData,
  } = useMoneyFlow()

  const [filter, setFilter] = useState<DateFilter>('month')
  const [customStart, setCustomStart] = useState(() => getMonthRange(getMonthKey(todayKey)).start)
  const [customEnd, setCustomEnd] = useState(todayKey)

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
      case 'yesterday': {
        const y = addDaysToKey(todayKey, -1)
        return { start: y, end: y }
      }
      case 'week':
        return { start: getWeekStartKey(todayKey, 1), end: todayKey }
      case 'month':
        return getMonthRange(getMonthKey(todayKey))
      case 'year':
        return { start: `${todayKey.slice(0, 4)}-01-01`, end: `${todayKey.slice(0, 4)}-12-31` }
      case 'custom':
        return { start: customStart, end: customEnd }
    }
  }, [filter, todayKey, customStart, customEnd])

  const filteredTxs = useMemo(
    () =>
      dataset.transactions.filter(
        (tx) => !tx.deletedAt && tx.dateKey >= range.start && tx.dateKey <= range.end,
      ),
    [dataset.transactions, range],
  )

  const cashFlow = useMemo(() => computeCashFlowSummary(filteredTxs), [filteredTxs])

  // Always show today/week/month/year snapshots
  const todayFlow = useMemo(
    () => computeCashFlowSummary(dataset.transactions.filter((tx) => tx.dateKey === todayKey)),
    [dataset.transactions, todayKey],
  )
  const monthKey = getMonthKey(todayKey)
  const monthTxs = useMemo(
    () => dataset.transactions.filter((tx) => getMonthKey(tx.dateKey) === monthKey),
    [dataset.transactions, monthKey],
  )
  const monthSpending = useMemo(() => computeCategorySpending(monthTxs), [monthTxs])

  // Monthly budget remaining
  const overallBudget = dataset.budgets.find((b) => b.active && b.period === 'monthly' && !b.categoryId)
  const totalMonthSpent = Array.from(monthSpending.values()).reduce((a, b) => a + b, 0)
  const remainingBudgetMinor = overallBudget ? overallBudget.amountMinor - totalMonthSpent : null

  // Category pie data
  const catMap = useMemo(
    () => new Map(dataset.categories.map((c) => [c.id, c])),
    [dataset.categories],
  )
  const pieData = useMemo(() => {
    const map = computeCategorySpending(filteredTxs)
    return Array.from(map.entries())
      .map(([catId, minor]) => ({
        name: catMap.get(catId)?.name ?? 'Other',
        value: minor / 100,
        color: catMap.get(catId)?.color ?? '#64748b',
      }))
      .filter((d) => d.value > 0)
      .sort((a, b) => b.value - a.value)
      .slice(0, 7)
  }, [filteredTxs, catMap])

  // Last 6 months bar chart
  const monthlyBarData = useMemo(() => {
    const buckets = new Map<string, { income: number; expense: number }>()
    for (let i = 5; i >= 0; i -= 1) {
      const d = addDaysToKey(todayKey, -i * 30)
      const mk = getMonthKey(d)
      buckets.set(mk, { income: 0, expense: 0 })
    }
    for (const [mk] of buckets) {
      const txs = dataset.transactions.filter((tx) => getMonthKey(tx.dateKey) === mk)
      const s = computeCashFlowSummary(txs)
      buckets.set(mk, { income: s.incomeMinor / 100, expense: s.expenseMinor / 100 })
    }
    return Array.from(buckets.entries()).map(([mk, val]) => ({
      month: mk.slice(5),
      Income: val.income,
      Expense: val.expense,
    }))
  }, [dataset.transactions, todayKey])

  // Pending recurring occurrences awaiting confirmation
  const pendingOccs = useMemo(
    () =>
      dataset.recurringOccurrences
        .filter((o) => o.status === 'pending')
        .sort((a, b) => a.occurrenceDate.localeCompare(b.occurrenceDate))
        .slice(0, 5),
    [dataset.recurringOccurrences],
  )
  const ruleMap = useMemo(
    () => new Map(dataset.recurringRules.map((r) => [r.id, r])),
    [dataset.recurringRules],
  )

  // Savings progress total
  const savingsStats = useMemo(() => {
    const target = dataset.savingsGoals.reduce((s, g) => s + g.targetMinor, 0)
    const allocated = dataset.goalAllocations.reduce((s, a) => s + a.amountMinor, 0)
    return { target, allocated, pct: target > 0 ? Math.min(100, Math.round((allocated / target) * 100)) : 0 }
  }, [dataset.savingsGoals, dataset.goalAllocations])

  // Upcoming bills preview
  const upcomingItems = useMemo(() => {
    return forecast.dailySeries
      .flatMap((d) =>
        d.items
          .filter((i) => i.kind !== 'income')
          .map((item) => ({ ...item, dateKey: d.dateKey })),
      )
      .slice(0, 5)
  }, [forecast.dailySeries])

  const recentTxs = useMemo(
    () =>
      [...dataset.transactions]
        .sort((a, b) => b.dateKey.localeCompare(a.dateKey) || b.createdAt.localeCompare(a.createdAt))
        .slice(0, 6),
    [dataset.transactions],
  )

  const accMap = useMemo(
    () => new Map(dataset.accounts.map((a) => [a.id, a])),
    [dataset.accounts],
  )

  // Overdue loans count
  const overdueLoansCount = dataset.loans.filter(
    (l) =>
      l.dueDate &&
      l.dueDate < todayKey &&
      l.status !== 'settled' &&
      l.status !== 'cancelled' &&
      computeLoanBalance(l, dataset.loanRepayments).outstandingMinor > 0,
  ).length

  if (dataset.accounts.length === 0) {
    return <WelcomeScreen />
  }

  return (
    <div className="animate-fade-in space-y-6">
      {/* Demo Data Notice Banner */}
      {isDemoData && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200/80 bg-amber-50/70 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
          <div className="flex items-center gap-2">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-600" />
            <span>
              <strong>Demo Mode:</strong> You are exploring with sample data. Clear it anytime to enter your real finances.
            </span>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="h-7 border-amber-300 bg-white px-2.5 text-[11px] text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:bg-slate-900 dark:text-amber-200"
            onClick={() => void resetAllData()}
          >
            <Trash2 className="h-3 w-3" /> Clear Demo & Start Fresh
          </Button>
        </div>
      )}

      {/* Header & Date Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">{t.nav.dashboard}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Today: {formatShortDate(todayKey, dataset.preferences.language)} · {dataset.preferences.timezone}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['today', 'yesterday', 'week', 'month', 'year', 'custom'] as DateFilter[]).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-medium capitalize transition ${
                filter === f
                  ? 'bg-teal-700 text-white dark:bg-teal-600'
                  : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-400 dark:ring-slate-800'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* Elevated Hero Balance Card */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 p-5 text-white shadow-sm sm:p-6 dark:border-slate-700/80 dark:bg-slate-900">
        <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs font-medium text-slate-400">{t.availableBalance}</p>
            <div className="mt-1 flex flex-wrap items-baseline gap-3">
              <p className="text-3xl font-bold tracking-tight tabular-nums sm:text-4xl">
                {fmt(netWorth.availableLiquidMinor)}
              </p>
              <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-slate-200 tabular-nums">
                Net Worth: {fmt(netWorth.netWorthMinor)}
              </span>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-300">
              <span>
                Safe today:{' '}
                <strong className="text-emerald-400 tabular-nums">
                  {fmt(forecast.safeToSpendTodayMinor)}
                </strong>
              </span>
              <span className="h-3 w-px bg-slate-700" />
              <span>
                Next salary in{' '}
                <strong className="text-white tabular-nums">
                  {forecast.daysUntilSalary} day{forecast.daysUntilSalary === 1 ? '' : 's'}
                </strong>{' '}
                ({formatShortDate(forecast.nextSalaryDate)})
              </span>
            </div>
            {/* Payday cycle progress bar */}
            <div className="mt-3 max-w-sm">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-teal-400 transition-all duration-300"
                  style={{
                    width: `${Math.max(5, Math.min(100, Math.round(((30 - forecast.daysUntilSalary) / 30) * 100)))}%`,
                  }}
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              className="bg-teal-500 text-slate-950 hover:bg-teal-400"
              onClick={() => setQuickEntryOpen(true)}
            >
              <Plus className="h-3.5 w-3.5" /> Quick Add
            </Button>
            <Link to="/accounts">
              <Button
                variant="outline"
                size="sm"
                className="border-slate-700 bg-slate-800/80 text-white hover:bg-slate-700 hover:text-white"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" /> Transfer
              </Button>
            </Link>
            <Link to="/forecast">
              <Button
                variant="outline"
                size="sm"
                className="border-slate-700 bg-slate-800/80 text-white hover:bg-slate-700 hover:text-white"
              >
                <TrendingUp className="h-3.5 w-3.5" /> Forecast
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {filter === 'custom' && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
          <Input type="date" className="w-40" value={customStart} onChange={(e) => setCustomStart(e.target.value)} />
          <span className="text-xs text-slate-400">to</span>
          <Input type="date" className="w-40" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} />
        </div>
      )}

      {/* Action Queue (only shown when attention is needed) */}
      {(pendingOccs.length > 0 || overdueLoansCount > 0 || forecast.shortageDate) && (
        <Card className="border-amber-200 bg-amber-50/50 dark:border-amber-900/60 dark:bg-amber-950/20">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-amber-900 dark:text-amber-200">
              <CalendarClock className="h-4 w-4" />
              Needs Your Attention
            </CardTitle>
            {pendingOccs.length > 0 && (
              <Link to="/recurring" className="text-xs font-medium text-amber-800 hover:underline dark:text-amber-300">
                Manage recurring
              </Link>
            )}
          </CardHeader>
          <CardContent className="space-y-2">
            {forecast.shortageDate && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
                <span className="flex items-center gap-1.5 font-medium">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Projected balance may go negative on {forecast.shortageDate}.
                </span>
                <Link to="/forecast" className="font-semibold underline">
                  Inspect Forecast
                </Link>
              </div>
            )}
            {overdueLoansCount > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-xs shadow-2xs dark:bg-slate-900">
                <span className="font-medium text-amber-800 dark:text-amber-300">
                  {overdueLoansCount} overdue loan{overdueLoansCount > 1 ? 's' : ''} past due date
                </span>
                <Link to="/loans" className="font-semibold text-teal-700 hover:underline dark:text-teal-400">
                  Review Loans
                </Link>
              </div>
            )}
            {pendingOccs.map((occ) => {
              const rule = ruleMap.get(occ.ruleId)
              if (!rule) return null
              return (
                <div
                  key={occ.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-xs shadow-2xs dark:bg-slate-900"
                >
                  <div>
                    <span className="font-semibold text-slate-900 dark:text-slate-100">{rule.title}</span>
                    <span className="ml-2 text-slate-500">{occ.occurrenceDate}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold tabular-nums">
                      {fmt(occ.amountMinor)}
                    </span>
                    <Button size="sm" className="h-7 px-2" onClick={() => void confirmOccurrence(occ.id)}>
                      <Check className="h-3.5 w-3.5" /> Confirm
                    </Button>
                    <Button variant="ghost" size="sm" className="h-7 px-2" onClick={() => void skipOccurrence(occ.id)}>
                      <X className="h-3.5 w-3.5" /> Skip
                    </Button>
                  </div>
                </div>
              )
            })}
          </CardContent>
        </Card>
      )}

      {/* Primary KPI Grid */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="capitalize">{filter} {t.income}</span>
              <ArrowDownLeft className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="mt-1.5 text-2xl font-bold tracking-tight tabular-nums text-emerald-600 dark:text-emerald-400">
              {fmt(cashFlow.incomeMinor)}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Today: <span className="tabular-nums">{fmt(todayFlow.incomeMinor)}</span> · Savings rate: {cashFlow.savingsRatePct}%
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="capitalize">{filter} {t.expenses}</span>
              <ArrowUpRight className="h-4 w-4 text-rose-600" />
            </div>
            <p className="mt-1.5 text-2xl font-bold tracking-tight tabular-nums text-rose-600 dark:text-rose-400">
              {fmt(cashFlow.expenseMinor)}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Today: <span className="tabular-nums">{fmt(todayFlow.expenseMinor)}</span>
              {remainingBudgetMinor !== null && (
                <> · Left: <strong className="tabular-nums">{fmt(remainingBudgetMinor)}</strong></>
              )}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="capitalize">{filter} Net Cash Flow</span>
              <TrendingUp className="h-4 w-4 text-teal-600" />
            </div>
            <p className={`mt-1.5 text-2xl font-bold tracking-tight tabular-nums ${cashFlow.netMinor < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-teal-700 dark:text-teal-400'}`}>
              {fmt(cashFlow.netMinor, { signed: true })}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Transfers excluded: <span className="tabular-nums">{fmt(cashFlow.transferVolumeMinor)}</span>
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>{t.projectedMonthEnd}</span>
              <Sparkles className="h-4 w-4 text-sky-600" />
            </div>
            <p className={`mt-1.5 text-2xl font-bold tracking-tight tabular-nums ${forecast.projectedMonthEndBalanceMinor < 0 ? 'text-rose-600' : ''}`}>
              {fmt(forecast.projectedMonthEndBalanceMinor)}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Based on recurring &amp; due loans
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Secondary Metrics Row */}
      <div className="grid gap-3 sm:grid-cols-3">

        <Link to="/loans" className="block">
          <Card className="transition hover:border-teal-300 dark:hover:border-teal-800">
            <CardContent className="pt-4 pb-4">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500">{t.lentOut} / {t.borrowed}</span>
                <HandCoins className="h-4 w-4 text-amber-600" />
              </div>
              <p className="mt-1 text-sm font-bold tabular-nums">
                <span className="text-emerald-600">{fmt(netWorth.lentOutstandingMinor, { compact: true })}</span>
                {' / '}
                <span className="text-rose-600">{fmt(netWorth.borrowedOutstandingMinor, { compact: true })}</span>
              </p>
              {overdueLoansCount > 0 && (
                <Badge variant="danger" className="mt-1">{overdueLoansCount} overdue</Badge>
              )}
            </CardContent>
          </Card>
        </Link>

        <Link to="/savings" className="block">
          <Card className="transition hover:border-teal-300 dark:hover:border-teal-800">
            <CardContent className="pt-4 pb-4">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500">Savings Progress</span>
                <PiggyBank className="h-4 w-4 text-emerald-600" />
              </div>
              <div className="mt-1.5 flex items-baseline justify-between text-xs">
                <span className="font-bold tabular-nums">{fmt(savingsStats.allocated, { compact: true })}</span>
                <span className="text-slate-500">{savingsStats.pct}% of {fmt(savingsStats.target, { compact: true })}</span>
              </div>
              <ProgressBar value={savingsStats.pct} className="mt-1.5" />
            </CardContent>
          </Card>
        </Link>

        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-500">Credit Card Liability</span>
              <Badge variant={netWorth.creditCardDebtMinor > 0 ? 'warning' : 'success'}>
                {netWorth.creditCardDebtMinor > 0 ? 'Due' : 'Clear'}
              </Badge>
            </div>
            <p className="mt-1 text-lg font-bold tabular-nums">
              {fmt(netWorth.creditCardDebtMinor)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Income vs Expenses (Last 6 Months)</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyBarData}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} vertical={false} />
                <XAxis dataKey="month" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis fontSize={11} tickLine={false} axisLine={false} width={48} />
                <Tooltip />
                <Bar dataKey="Income" fill="#059669" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Expense" fill="#e11d48" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Spending Breakdown</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            {pieData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                No expenses in selected range
              </div>
            ) : (
              <div className="flex h-full flex-col">
                <div className="h-40">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={42} outerRadius={68} paddingAngle={2}>
                        {pieData.map((entry, idx) => (
                          <Cell key={idx} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-2 space-y-1 overflow-y-auto text-xs">
                  {pieData.slice(0, 4).map((d) => (
                    <div key={d.name} className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 truncate">
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: d.color }} />
                        {d.name}
                      </span>
                      <span className="font-medium tabular-nums">
                        {fmt(Math.round(d.value * 100))}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Bottom Grid: Accounts, Insights, Recent Transactions & Upcoming */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Accounts */}
        <Card>
          <CardHeader>
            <CardTitle>Accounts</CardTitle>
            <Link to="/accounts" className="text-xs font-medium text-teal-600 hover:underline">
              Manage
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {dataset.accounts
              .filter((a) => !a.archived)
              .map((acc) => {
                const bal = accountBalances.get(acc.id) ?? 0
                return (
                  <div
                    key={acc.id}
                    className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/40"
                  >
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: acc.color }} />
                      <div>
                        <p className="font-medium text-slate-900 dark:text-slate-100">{acc.name}</p>
                        <p className="text-[10px] capitalize text-slate-500">{acc.type.replace('_', ' ')}</p>
                      </div>
                    </div>
                    <span className={`font-semibold tabular-nums ${bal < 0 ? 'text-rose-600' : ''}`}>
                      {fmt(bal)}
                    </span>
                  </div>
                )
              })}
          </CardContent>
        </Card>

        {/* Smart Insights */}
        <Card>
          <CardHeader>
            <CardTitle>{t.smartInsights}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {insights.slice(0, 4).map((ins) => (
              <div
                key={ins.id}
                className="rounded-lg border border-slate-100 bg-slate-50/70 p-2.5 text-xs dark:border-slate-800 dark:bg-slate-800/30"
              >
                <div className="flex items-start gap-2">
                  {ins.severity === 'danger' || ins.severity === 'warning' ? (
                    <AlertTriangle
                      className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                        ins.severity === 'danger' ? 'text-rose-500' : 'text-amber-500'
                      }`}
                    />
                  ) : (
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-600" />
                  )}
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 dark:text-slate-100">{ins.title}</p>
                    <p className="mt-0.5 text-slate-600 dark:text-slate-400">{ins.message}</p>
                    <p className="mt-1 text-[10px] text-slate-400">{ins.explanation}</p>
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Upcoming Bills */}
        <Card>
          <CardHeader>
            <CardTitle>{t.upcomingBills}</CardTitle>
            <Link to="/forecast" className="text-xs font-medium text-teal-600 hover:underline">
              Forecast
            </Link>
          </CardHeader>
          <CardContent className="space-y-2">
            {upcomingItems.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">
                No upcoming recurring obligations scheduled.
              </p>
            ) : (
              upcomingItems.map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/40"
                >
                  <div>
                    <p className="font-medium text-slate-900 dark:text-slate-100">{item.title}</p>
                    <p className="text-[10px] text-slate-500">{formatShortDate(item.dateKey)}</p>
                  </div>
                  <span className="font-semibold tabular-nums text-rose-600 dark:text-rose-400">
                    -{fmt(item.amountMinor)}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Transactions */}
      <Card>
        <CardHeader>
          <CardTitle>{t.recentTransactions}</CardTitle>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => setQuickEntryOpen(true)}>
              <Plus className="h-3.5 w-3.5" /> Add
            </Button>
            <Link to="/transactions" className="text-xs font-medium text-teal-600 hover:underline">
              View all
            </Link>
          </div>
        </CardHeader>
        <CardContent>
          {recentTxs.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">
              No transactions yet. Press <strong>N</strong> to log your first entry!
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
                  <div key={tx.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-900 dark:text-slate-100">
                        {tx.payee || cat?.name || tx.type.replace(/_/g, ' ')}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {formatShortDate(tx.dateKey)} · {acc?.name ?? 'Account'}
                        {cat ? ` · ${cat.name}` : ''}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 font-semibold tabular-nums ${
                        isNeutral
                          ? 'text-slate-600 dark:text-slate-400'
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
  )
}
