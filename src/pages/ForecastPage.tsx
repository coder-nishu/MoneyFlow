import { AlertTriangle, Calculator, CheckCircle2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
} from '../components/ui'
import { evaluatePurchaseAffordability } from '../lib/forecasting'
import { formatMoney, parseAmountToMinor } from '../lib/money'
import { useMoneyFlow } from '../store/MoneyFlowContext'

export function ForecastPage() {
  const { dataset, forecast } = useMoneyFlow()
  const [purchaseAmount, setPurchaseAmount] = useState('')
  const [bufferAmount, setBufferAmount] = useState('5000')

  const fmt = (minor: number) =>
    formatMoney(minor, {
      currency: dataset.preferences.currency,
      locale: dataset.preferences.language,
      hide: dataset.preferences.hideBalances,
    })

  const chartData = useMemo(
    () =>
      forecast.dailySeries.map((pt) => ({
        date: pt.dateKey.slice(5),
        Balance: Math.round(pt.projectedBalanceMinor / 100),
      })),
    [forecast.dailySeries],
  )

  const purchaseMinor = parseAmountToMinor(purchaseAmount)
  const bufferMinor = parseAmountToMinor(bufferAmount)
  const affordability = useMemo(() => {
    if (purchaseMinor <= 0) return null
    return evaluatePurchaseAffordability({
      forecast,
      purchaseAmountMinor: purchaseMinor,
      reserveBufferMinor: bufferMinor,
    })
  }, [forecast, purchaseMinor, bufferMinor])

  return (
    <div className="animate-fade-in space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Financial Forecasting</h1>
        <p className="text-xs text-slate-500">
          Deterministic cash-flow projection. Unconfirmed future salary and lent loan repayments are excluded from safe-to-spend cash.
        </p>
      </div>

      {forecast.shortageDate && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold">Potential Cash Shortage Detected</p>
            <p className="mt-0.5">
              Projected balance may turn negative on <strong>{forecast.shortageDate}</strong> based
              on upcoming fixed bills, office expenses, and borrowed loan repayments.
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="pt-4 pb-4">
            <p className="text-xs text-slate-500">Safe-to-Spend Today</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-emerald-600">
              {fmt(forecast.safeToSpendTodayMinor)}
            </p>
            <p className="text-[11px] text-slate-400">
              {forecast.daysUntilSalary} days to {forecast.nextSalaryDate}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <p className="text-xs text-slate-500">Remaining Office Expenses</p>
            <p className="mt-1 text-xl font-bold tabular-nums">
              {fmt(forecast.remainingOfficeExpensesMinor)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <p className="text-xs text-slate-500">Upcoming Fixed Bills & Loans</p>
            <p className="mt-1 text-xl font-bold tabular-nums">
              {fmt(forecast.upcomingFixedExpensesMinor + forecast.upcomingLoanRepaymentsDueMinor)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <p className="text-xs text-slate-500">Projected Month-End</p>
            <p className={`mt-1 text-xl font-bold tabular-nums ${forecast.projectedMonthEndBalanceMinor < 0 ? 'text-rose-600' : ''}`}>
              {fmt(forecast.projectedMonthEndBalanceMinor)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Daily Projection Chart */}
      <Card>
        <CardHeader>
          <CardTitle>Projected Daily Balance (Next {forecast.dailySeries.length} Days)</CardTitle>
        </CardHeader>
        <CardContent className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} vertical={false} />
              <XAxis dataKey="date" fontSize={11} tickLine={false} axisLine={false} />
              <YAxis fontSize={11} tickLine={false} axisLine={false} width={56} />
              <Tooltip />
              <ReferenceLine y={0} stroke="#e11d48" strokeDasharray="4 4" />
              <Area
                type="monotone"
                dataKey="Balance"
                stroke="#0f766e"
                fill="#14b8a6"
                fillOpacity={0.18}
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Purchase Affordability Calculator */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calculator className="h-4 w-4 text-teal-600" />
            Purchase Affordability Calculator
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>Planned Purchase Amount ({dataset.preferences.currency})</Label>
              <Input
                inputMode="decimal"
                placeholder="e.g. 12000"
                value={purchaseAmount}
                onChange={(e) => setPurchaseAmount(e.target.value)}
              />
            </div>
            <div>
              <Label>Minimum Safety Buffer ({dataset.preferences.currency})</Label>
              <Input
                inputMode="decimal"
                value={bufferAmount}
                onChange={(e) => setBufferAmount(e.target.value)}
              />
            </div>
          </div>

          {affordability && (
            <div
              className={`rounded-xl border p-4 text-xs ${
                affordability.canAfford
                  ? 'border-emerald-200 bg-emerald-50/60 dark:border-emerald-900/60 dark:bg-emerald-950/20'
                  : 'border-rose-200 bg-rose-50/60 dark:border-rose-900/60 dark:bg-rose-950/20'
              }`}
            >
              <div className="flex items-center gap-2 font-semibold">
                {affordability.canAfford ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-rose-600" />
                )}
                <span>{affordability.canAfford ? 'Affordable Now' : 'Not Recommended Right Now'}</span>
                <Badge variant={affordability.canAfford ? 'success' : 'danger'}>
                  {affordability.canAfford ? 'Safe' : 'Risk'}
                </Badge>
              </div>
              <p className="mt-1.5 text-slate-700 dark:text-slate-300">
                {affordability.recommendation}
              </p>
              <div className="mt-3 grid grid-cols-3 gap-2">
                <div>
                  <span className="text-slate-500">New Balance</span>
                  <p className="font-bold tabular-nums">{fmt(affordability.newAvailableMinor)}</p>
                </div>
                <div>
                  <span className="text-slate-500">New Month-End</span>
                  <p className="font-bold tabular-nums">{fmt(affordability.newMonthEndBalanceMinor)}</p>
                </div>
                <div>
                  <span className="text-slate-500">New Safe/Day</span>
                  <p className="font-bold tabular-nums">{fmt(affordability.newSafeToSpendMinor)}</p>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
