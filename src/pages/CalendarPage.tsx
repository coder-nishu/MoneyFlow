import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '../components/ui'
import { computeCashFlowSummary } from '../lib/ledger'
import { formatMoney } from '../lib/money'
import { evaluateRuleOnDate, getNextSalaryDate } from '../lib/recurrence'
import {
  formatDateKey,
  formatMonthLabel,
  formatReadableDate,
  getDayOfWeek,
  getDaysInMonth,
  getMonthKey,
  getNextMonthKey,
  getPrevMonthKey,
  parseDateKey,
} from '../lib/utils'
import { useMoneyFlow } from '../store/MoneyFlowContext'

export function CalendarPage() {
  const { dataset, todayKey, forecast, addCalendarException } = useMoneyFlow()
  const [monthKey, setMonthKey] = useState(() => getMonthKey(todayKey))
  const [selectedDate, setSelectedDate] = useState(todayKey)

  const fmt = (minor: number, compact = false) =>
    formatMoney(minor, {
      currency: dataset.preferences.currency,
      locale: dataset.preferences.language,
      hide: dataset.preferences.hideBalances,
      compact,
    })

  const { year, month } = parseDateKey(`${monthKey}-01`)
  const daysInMonth = getDaysInMonth(year, month)
  const firstDow = getDayOfWeek(`${monthKey}-01`)
  const nextSalaryDate = getNextSalaryDate(
    `${monthKey}-01`,
    dataset.preferences.salaryDayOfMonth,
  )

  const forecastMap = useMemo(
    () => new Map(forecast.dailySeries.map((pt) => [pt.dateKey, pt])),
    [forecast.dailySeries],
  )

  const cells = useMemo(() => {
    const out: Array<string | null> = []
    for (let i = 0; i < firstDow; i += 1) out.push(null)
    for (let d = 1; d <= daysInMonth; d += 1) {
      out.push(formatDateKey(year, month, d))
    }
    return out
  }, [firstDow, daysInMonth, year, month])

  const selectedTxs = dataset.transactions.filter((t) => t.dateKey === selectedDate)
  const selectedExceptions = dataset.calendarExceptions.filter(
    (e) => e.exceptionDate === selectedDate,
  )
  const selectedRules = dataset.recurringRules
    .map((r) =>
      evaluateRuleOnDate(r, selectedDate, dataset.preferences.workingDays, dataset.calendarExceptions),
    )
    .filter((x): x is NonNullable<typeof x> => Boolean(x))
  const selectedLoans = dataset.loans.filter((l) => l.dueDate === selectedDate)

  return (
    <div className="animate-fade-in space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Financial Calendar</h1>
          <p className="text-xs text-slate-500">
            Click any date to inspect transactions, salary, office expenses, loans, and projected balance.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={() => setMonthKey(getPrevMonthKey(monthKey))}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="min-w-36 text-center text-sm font-semibold">
            {formatMonthLabel(monthKey, dataset.preferences.language)}
          </span>
          <Button variant="outline" size="icon" onClick={() => setMonthKey(getNextMonthKey(monthKey))}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardContent className="p-3 sm:p-4">
            <div className="mb-2 grid grid-cols-7 text-center text-[11px] font-medium text-slate-500">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d} className="py-1">{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {cells.map((dateKey, idx) => {
                if (!dateKey) return <div key={idx} className="h-20 rounded-lg bg-slate-50/40 dark:bg-slate-900/30" />
                const txs = dataset.transactions.filter((t) => t.dateKey === dateKey)
                const flow = computeCashFlowSummary(txs)
                const isToday = dateKey === todayKey
                const isSelected = dateKey === selectedDate
                const isPayday = dateKey === nextSalaryDate
                const hasHoliday = dataset.calendarExceptions.some(
                  (e) => e.exceptionDate === dateKey && !e.ruleId,
                )
                const hasLoanDue = dataset.loans.some((l) => l.dueDate === dateKey)
                const proj = forecastMap.get(dateKey)

                return (
                  <button
                    key={dateKey}
                    type="button"
                    onClick={() => setSelectedDate(dateKey)}
                    className={`flex h-20 cursor-pointer flex-col justify-between rounded-lg border p-1.5 text-left text-[10px] transition ${
                      isSelected
                        ? 'border-teal-600 bg-teal-50/60 dark:bg-teal-950/30'
                        : isToday
                          ? 'border-teal-300 bg-white dark:bg-slate-900'
                          : 'border-slate-100 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/70'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className={`font-semibold ${isToday ? 'text-teal-700 dark:text-teal-400' : ''}`}>
                        {Number(dateKey.slice(8))}
                      </span>
                      <div className="flex gap-0.5">
                        {isPayday && <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" title="Salary Day" />}
                        {hasLoanDue && <span className="h-1.5 w-1.5 rounded-full bg-amber-500" title="Loan Due" />}
                        {hasHoliday && <span className="h-1.5 w-1.5 rounded-full bg-sky-500" title="Holiday/Leave" />}
                      </div>
                    </div>
                    <div className="space-y-0.5 overflow-hidden leading-tight">
                      {flow.incomeMinor > 0 && (
                        <p className="truncate font-medium text-emerald-600 tabular-nums">
                          +{fmt(flow.incomeMinor, true)}
                        </p>
                      )}
                      {flow.expenseMinor > 0 && (
                        <p className="truncate font-medium text-rose-600 tabular-nums">
                          -{fmt(flow.expenseMinor, true)}
                        </p>
                      )}
                      {proj && dateKey > todayKey && (
                        <p className="truncate text-[9px] text-slate-400 tabular-nums">
                          {fmt(proj.projectedBalanceMinor, true)}
                        </p>
                      )}
                    </div>
                  </button>
                )
              })}
            </div>
          </CardContent>
        </Card>

        {/* Selected Date Detail */}
        <Card>
          <CardHeader>
            <CardTitle>{formatReadableDate(selectedDate, dataset.preferences.language)}</CardTitle>
            <Button
              variant="outline"
              size="sm"
              className="h-7 px-2 text-[11px]"
              onClick={() =>
                void addCalendarException({
                  exceptionDate: selectedDate,
                  kind: 'holiday',
                  reason: 'Marked from calendar',
                })
              }
            >
              Mark Holiday
            </Button>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            {forecastMap.get(selectedDate) && (
              <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/40">
                <p className="text-[11px] text-slate-500">Projected Balance</p>
                <p className="text-lg font-bold tabular-nums">
                  {fmt(forecastMap.get(selectedDate)!.projectedBalanceMinor)}
                </p>
              </div>
            )}

            {selectedExceptions.length > 0 && (
              <div className="space-y-1">
                <p className="font-semibold text-slate-500">Exceptions</p>
                {selectedExceptions.map((e) => (
                  <Badge key={e.id} variant="info" className="mr-1 capitalize">
                    {e.kind.replace('_', ' ')}{e.reason ? `: ${e.reason}` : ''}
                  </Badge>
                ))}
              </div>
            )}

            {selectedLoans.length > 0 && (
              <div className="space-y-1.5">
                <p className="font-semibold text-slate-500">Loan Deadlines</p>
                {selectedLoans.map((l) => (
                  <div key={l.id} className="rounded-lg bg-amber-50 p-2 dark:bg-amber-950/30">
                    <p className="font-medium">{l.title}</p>
                    <p className="text-[11px] capitalize text-slate-500">
                      {l.direction} · {fmt(l.principalMinor)}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {selectedRules.length > 0 && (
              <div className="space-y-1.5">
                <p className="font-semibold text-slate-500">Recurring Scheduled</p>
                {selectedRules.map((ev) => (
                  <div key={ev.rule.id} className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-2 dark:bg-slate-800/40">
                    <span className={ev.skipped ? 'line-through text-slate-400' : 'font-medium'}>
                      {ev.rule.title}
                    </span>
                    <span className="tabular-nums">
                      {ev.skipped ? 'Skipped' : fmt(ev.amountMinor)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-1.5">
              <p className="font-semibold text-slate-500">Recorded Transactions ({selectedTxs.length})</p>
              {selectedTxs.length === 0 ? (
                <p className="text-slate-400">No recorded transactions on this date.</p>
              ) : (
                selectedTxs.map((tx) => (
                  <div key={tx.id} className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-2 dark:bg-slate-800/40">
                    <span className="truncate">{tx.payee || tx.type}</span>
                    <span className={`font-semibold tabular-nums ${tx.type === 'income' ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {fmt(tx.amountMinor)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
