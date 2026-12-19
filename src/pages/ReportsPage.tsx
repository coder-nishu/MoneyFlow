import { Download, Printer } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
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
} from '../components/ui'
import { exportTransactionsToCsv } from '../lib/csv'
import { computeCashFlowSummary, computeCategorySpending } from '../lib/ledger'
import { formatMoney } from '../lib/money'
import { diffDaysBetweenKeys, downloadTextFile, getMonthKey, getMonthRange } from '../lib/utils'
import { useMoneyFlow } from '../store/MoneyFlowContext'

export function ReportsPage() {
  const { dataset, todayKey } = useMoneyFlow()
  const defaultRange = getMonthRange(getMonthKey(todayKey))
  const [startDate, setStartDate] = useState(defaultRange.start)
  const [endDate, setEndDate] = useState(defaultRange.end)

  const fmt = (minor: number) =>
    formatMoney(minor, {
      currency: dataset.preferences.currency,
      locale: dataset.preferences.language,
      hide: dataset.preferences.hideBalances,
    })

  const txs = useMemo(
    () =>
      dataset.transactions.filter(
        (t) => !t.deletedAt && t.dateKey >= startDate && t.dateKey <= endDate,
      ),
    [dataset.transactions, startDate, endDate],
  )

  const catMap = useMemo(
    () => new Map(dataset.categories.map((c) => [c.id, c])),
    [dataset.categories],
  )
  const summary = useMemo(() => computeCashFlowSummary(txs), [txs])
  const catSpend = useMemo(() => computeCategorySpending(txs), [txs])

  const dayCount = Math.max(1, diffDaysBetweenKeys(startDate, endDate) + 1)
  const avgDailyExpense = Math.round(summary.expenseMinor / dayCount)

  const officeTransportMinor = catSpend.get('cat_office_transport') ?? 0
  const officeFoodMinor = catSpend.get('cat_office_food') ?? 0

  const recurringExpenseMinor = txs
    .filter((t) => t.type === 'expense' && t.recurringRuleId)
    .reduce((s, t) => s + t.amountMinor, 0)
  const irregularExpenseMinor = Math.max(0, summary.expenseMinor - recurringExpenseMinor)

  const categoryChartData = useMemo(
    () =>
      Array.from(catSpend.entries())
        .map(([id, minor]) => ({
          name: catMap.get(id)?.name ?? 'Other',
          Amount: Math.round(minor / 100),
        }))
        .filter((r) => r.Amount > 0)
        .sort((a, b) => b.Amount - a.Amount)
        .slice(0, 10),
    [catSpend, catMap],
  )

  const largestTxs = useMemo(
    () =>
      [...txs]
        .filter((t) => t.type === 'expense')
        .sort((a, b) => b.amountMinor - a.amountMinor)
        .slice(0, 8),
    [txs],
  )

  return (
    <div className="animate-fade-in space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Financial Reports</h1>
          <p className="text-xs text-slate-500">
            Interactive analysis for {startDate} to {endDate} ({dayCount} days)
          </p>
        </div>
        <div className="no-print flex flex-wrap items-center gap-2">
          <Input type="date" className="w-36" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          <span className="text-xs text-slate-400">to</span>
          <Input type="date" className="w-36" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              downloadTextFile(
                `moneyflow-report-${startDate}-to-${endDate}.csv`,
                exportTransactionsToCsv(txs, dataset.accounts, dataset.categories),
                'text/csv;charset=utf-8',
              )
            }
          >
            <Download className="h-3.5 w-3.5" /> CSV
          </Button>
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" /> Print
          </Button>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="pt-4 pb-4">
            <p className="text-xs text-slate-500">Total Income</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-emerald-600">{fmt(summary.incomeMinor)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <p className="text-xs text-slate-500">Total Expenses</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-rose-600">{fmt(summary.expenseMinor)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <p className="text-xs text-slate-500">Avg Daily Spending</p>
            <p className="mt-1 text-xl font-bold tabular-nums">{fmt(avgDailyExpense)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <p className="text-xs text-slate-500">Savings Rate</p>
            <p className="mt-1 text-xl font-bold tabular-nums">{summary.savingsRatePct}%</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Card>
          <CardContent className="pt-4 pb-4">
            <p className="text-xs font-semibold text-slate-500">Office Expenses Summary</p>
            <div className="mt-2 flex justify-between text-sm">
              <span>Office Commute: <strong>{fmt(officeTransportMinor)}</strong></span>
              <span>Office Food: <strong>{fmt(officeFoodMinor)}</strong></span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <p className="text-xs font-semibold text-slate-500">Recurring vs Irregular Expenses</p>
            <div className="mt-2 flex justify-between text-sm">
              <span>Recurring: <strong>{fmt(recurringExpenseMinor)}</strong></span>
              <span>Irregular: <strong>{fmt(irregularExpenseMinor)}</strong></span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Category Breakdown Chart */}
      <Card>
        <CardHeader>
          <CardTitle>Spending by Category</CardTitle>
        </CardHeader>
        <CardContent className="h-72">
          {categoryChartData.length === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-slate-400">
              No expense data in this date range.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryChartData} layout="vertical" margin={{ left: 24 }}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} horizontal={false} />
                <XAxis type="number" fontSize={11} />
                <YAxis type="category" dataKey="name" fontSize={11} width={110} />
                <Tooltip />
                <Bar dataKey="Amount" fill="#0f766e" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      {/* Largest Transactions */}
      <Card>
        <CardHeader>
          <CardTitle>Largest Expenses</CardTitle>
        </CardHeader>
        <CardContent>
          {largestTxs.length === 0 ? (
            <p className="text-xs text-slate-400">No expenses in this period.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {largestTxs.map((tx) => (
                <div key={tx.id} className="flex items-center justify-between py-2 text-xs">
                  <div>
                    <span className="font-semibold">{tx.payee || 'Expense'}</span>
                    <Badge variant="neutral" className="ml-2">
                      {catMap.get(tx.categoryId ?? '')?.name ?? 'Other'}
                    </Badge>
                    <span className="ml-2 text-slate-400">{tx.dateKey}</span>
                  </div>
                  <span className="font-bold tabular-nums text-rose-600">{fmt(tx.amountMinor)}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
