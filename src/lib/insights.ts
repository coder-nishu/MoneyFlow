import type {
  Budget,
  Category,
  Loan,
  LoanRepayment,
  Transaction,
} from '../types/domain'
import type { ForecastSummary } from './forecasting'
import { computeCategorySpending, computeLoanBalance } from './ledger'
import { formatMoney } from './money'
import { getMonthKey, getPrevMonthKey } from './utils'

export interface FinancialInsight {
  id: string
  severity: 'info' | 'warning' | 'danger' | 'success'
  title: string
  message: string
  explanation: string
  actionPath?: string
}

export function generateInsights(params: {
  todayKey: string
  currency: string
  locale: 'en' | 'bn'
  hideBalances: boolean
  transactions: Transaction[]
  categories: Category[]
  budgets: Budget[]
  loans: Loan[]
  loanRepayments: LoanRepayment[]
  forecast: ForecastSummary
}): FinancialInsight[] {
  const {
    todayKey,
    currency,
    locale,
    hideBalances,
    transactions,
    categories,
    budgets,
    loans,
    loanRepayments,
    forecast,
  } = params

  const fmt = (m: number) => formatMoney(m, { currency, locale, hide: hideBalances })
  const insights: FinancialInsight[] = []
  const monthKey = getMonthKey(todayKey)
  const prevMonthKey = getPrevMonthKey(monthKey)

  // 1. Safe-to-spend explanation
  insights.push({
    id: 'safe-to-spend',
    severity: forecast.safeToSpendTodayMinor > 0 ? 'info' : 'warning',
    title:
      forecast.safeToSpendTodayMinor > 0
        ? `Safe to spend ${fmt(forecast.safeToSpendTodayMinor)} today`
        : 'Tight budget until next payday',
    message:
      forecast.daysUntilSalary > 0
        ? `Next salary is expected in ${forecast.daysUntilSalary} day${forecast.daysUntilSalary === 1 ? '' : 's'} (${forecast.nextSalaryDate}).`
        : `Payday (${forecast.nextSalaryDate}) is today! Confirm your salary once received.`,
    explanation: `Calculated from available liquid balance (${fmt(forecast.availableLiquidMinor)}) minus remaining obligations and planned savings (${fmt(forecast.plannedSavingsRemainingMinor)}), divided evenly across days until payday. Unconfirmed future income is excluded.`,
    actionPath: '/forecast',
  })

  // 2. Projected shortage alert
  if (forecast.shortageDate) {
    insights.push({
      id: 'cash-shortage',
      severity: 'danger',
      title: 'Projected negative balance warning',
      message: `Your projected balance may fall below zero on ${forecast.shortageDate}.`,
      explanation: `Based on current liquid balance minus upcoming fixed bills, office expenses, and borrowed loan repayments due before that date.`,
      actionPath: '/forecast',
    })
  }

  // 3. Overdue loans
  const overdueLoans = loans.filter((l) => {
    if (!l.dueDate || l.dueDate >= todayKey) return false
    if (l.status === 'settled' || l.status === 'cancelled' || l.status === 'written_off') return false
    return computeLoanBalance(l, loanRepayments).outstandingMinor > 0
  })
  if (overdueLoans.length > 0) {
    const first = overdueLoans[0]
    const bal = computeLoanBalance(first, loanRepayments).outstandingMinor
    insights.push({
      id: 'overdue-loans',
      severity: 'warning',
      title: `${overdueLoans.length} overdue loan${overdueLoans.length > 1 ? 's' : ''}`,
      message: `${first.title} (${fmt(bal)}) passed its due date (${first.dueDate}).`,
      explanation: `Tracked separately from ordinary income/expense to keep your cash flow accurate.`,
      actionPath: '/loans',
    })
  }

  // 4. Budget threshold warnings
  const thisMonthTxs = transactions.filter(
    (t) => !t.deletedAt && getMonthKey(t.dateKey) === monthKey,
  )
  const prevMonthTxs = transactions.filter(
    (t) => !t.deletedAt && getMonthKey(t.dateKey) === prevMonthKey,
  )
  const thisSpending = computeCategorySpending(thisMonthTxs)
  const prevSpending = computeCategorySpending(prevMonthTxs)

  for (const b of budgets) {
    if (!b.active || b.period !== 'monthly') continue
    const spent = b.categoryId
      ? (thisSpending.get(b.categoryId) ?? 0)
      : Array.from(thisSpending.values()).reduce((a, v) => a + v, 0)
    if (b.amountMinor <= 0) continue
    const pct = Math.round((spent / b.amountMinor) * 100)
    if (pct >= 100) {
      insights.push({
        id: `budget-over-${b.id}`,
        severity: 'danger',
        title: `${b.name} exceeded (${pct}%)`,
        message: `You spent ${fmt(spent)} against your ${fmt(b.amountMinor)} budget.`,
        explanation: `Budget utilization is calculated from recorded expenses and refunds in ${monthKey}.`,
        actionPath: '/budgets',
      })
    } else if (pct >= b.alertThresholdPct) {
      insights.push({
        id: `budget-near-${b.id}`,
        severity: 'warning',
        title: `Approaching ${b.name} (${pct}%)`,
        message: `${fmt(b.amountMinor - spent)} remaining out of ${fmt(b.amountMinor)}.`,
        explanation: `Triggered because spending crossed your ${b.alertThresholdPct}% alert threshold.`,
        actionPath: '/budgets',
      })
    }
  }

  // 5. Month-over-month category spike detection
  const catMap = new Map(categories.map((c) => [c.id, c]))
  for (const [catId, thisAmt] of thisSpending.entries()) {
    const prevAmt = prevSpending.get(catId) ?? 0
    if (prevAmt >= 50_000 && thisAmt > prevAmt * 1.25) {
      const pctIncrease = Math.round(((thisAmt - prevAmt) / prevAmt) * 100)
      const catName = catMap.get(catId)?.name ?? 'Category'
      insights.push({
        id: `mom-spike-${catId}`,
        severity: 'warning',
        title: `${catName} up ${pctIncrease}% vs last month`,
        message: `${fmt(thisAmt)} this month compared with ${fmt(prevAmt)} in ${prevMonthKey}.`,
        explanation: `Flags categories exceeding last month's total by more than 25% (minimum ৳500 baseline).`,
        actionPath: '/reports',
      })
    }
  }

  return insights.slice(0, 6)
}
