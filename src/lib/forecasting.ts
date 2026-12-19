import type {
  CalendarException,
  GoalAllocation,
  Loan,
  LoanRepayment,
  RecurringOccurrence,
  RecurringRule,
  SavingsGoal,
} from '../types/domain'
import { computeLoanBalance } from './ledger'
import {
  evaluateRuleOnDate,
  getDaysUntilNextSalary,
} from './recurrence'
import {
  addDaysToKey,
  diffDaysBetweenKeys,
  getMonthKey,
  getMonthRange,
} from './utils'

export interface DailyForecastPoint {
  dateKey: string
  projectedBalanceMinor: number
  expectedIncomeMinor: number
  expectedExpenseMinor: number
  items: Array<{ title: string; amountMinor: number; kind: 'income' | 'expense' | 'loan' }>
}

export interface ForecastSummary {
  todayKey: string
  nextSalaryDate: string
  daysUntilSalary: number
  availableLiquidMinor: number
  upcomingIncomeMinor: number
  upcomingFixedExpensesMinor: number
  remainingOfficeExpensesMinor: number
  upcomingLoanRepaymentsDueMinor: number
  plannedSavingsRemainingMinor: number
  safeToSpendTodayMinor: number
  projectedBalanceAtPaydayMinor: number
  projectedMonthEndBalanceMinor: number
  shortageDate: string | null
  dailySeries: DailyForecastPoint[]
}

export function buildForecast(params: {
  todayKey: string
  availableLiquidMinor: number
  salaryDayOfMonth: number
  workingDays: number[]
  rules: RecurringRule[]
  occurrences: RecurringOccurrence[]
  exceptions: CalendarException[]
  loans: Loan[]
  loanRepayments: LoanRepayment[]
  savingsGoals: SavingsGoal[]
  goalAllocations: GoalAllocation[]
  horizonDays?: number
}): ForecastSummary {
  const {
    todayKey,
    availableLiquidMinor,
    salaryDayOfMonth,
    workingDays,
    rules,
    occurrences,
    exceptions,
    loans,
    loanRepayments,
    savingsGoals,
    goalAllocations,
    horizonDays = 45,
  } = params

  const { nextSalaryDate, daysRemaining: daysUntilSalary } = getDaysUntilNextSalary(
    todayKey,
    salaryDayOfMonth,
  )
  const monthKey = getMonthKey(todayKey)
  const { end: monthEndKey } = getMonthRange(monthKey)

  // Planned savings remaining this month (never double-counted as an expense)
  const monthlyPlannedSavingsMinor = savingsGoals
    .filter((g) => !g.completed)
    .reduce((sum, g) => sum + (g.monthlyAllocationMinor || 0), 0)

  const allocatedThisMonthMinor = goalAllocations
    .filter((a) => getMonthKey(a.allocatedAt) === monthKey && a.amountMinor > 0)
    .reduce((sum, a) => sum + a.amountMinor, 0)

  const plannedSavingsRemainingMinor = Math.max(
    0,
    monthlyPlannedSavingsMinor - allocatedThisMonthMinor,
  )

  const confirmedOccKeys = new Set(
    occurrences
      .filter((o) => o.status === 'confirmed' || o.status === 'skipped')
      .map((o) => `${o.ruleId}:${o.occurrenceDate}`),
  )

  // Index borrowed loan due dates (conservative: do NOT treat uncertain lent repayments as available cash)
  const dueLoansByDate = new Map<string, Array<{ title: string; amountMinor: number }>>()
  for (const loan of loans) {
    if (loan.direction !== 'borrowed' || !loan.dueDate) continue
    if (loan.status === 'settled' || loan.status === 'cancelled' || loan.status === 'written_off') continue
    const bal = computeLoanBalance(loan, loanRepayments).outstandingMinor
    if (bal <= 0) continue
    const list = dueLoansByDate.get(loan.dueDate) ?? []
    list.push({ title: `Repay: ${loan.title}`, amountMinor: bal })
    dueLoansByDate.set(loan.dueDate, list)
  }

  let runningBalance = availableLiquidMinor
  let upcomingIncomeMinor = 0
  let upcomingFixedExpensesMinor = 0
  let remainingOfficeExpensesMinor = 0
  let upcomingLoanRepaymentsDueMinor = 0
  let shortageDate: string | null = null
  let projectedMonthEndBalanceMinor = availableLiquidMinor
  let projectedBalanceAtPaydayMinor = availableLiquidMinor

  const dailySeries: DailyForecastPoint[] = []
  const maxDays = Math.max(
    horizonDays,
    diffDaysBetweenKeys(todayKey, nextSalaryDate) + 5,
    diffDaysBetweenKeys(todayKey, monthEndKey) + 1,
  )

  for (let i = 0; i <= maxDays; i += 1) {
    const dateKey = addDaysToKey(todayKey, i)
    let expectedIncomeMinor = 0
    let expectedExpenseMinor = 0
    const items: DailyForecastPoint['items'] = []

    for (const rule of rules) {
      if (rule.status !== 'active') continue
      if (confirmedOccKeys.has(`${rule.id}:${dateKey}`)) continue
      const ev = evaluateRuleOnDate(rule, dateKey, workingDays, exceptions)
      if (!ev || ev.skipped) continue

      if (rule.type === 'income') {
        expectedIncomeMinor += ev.amountMinor
        items.push({ title: rule.title, amountMinor: ev.amountMinor, kind: 'income' })
        if (dateKey <= monthEndKey) upcomingIncomeMinor += ev.amountMinor
      } else if (rule.type === 'expense') {
        expectedExpenseMinor += ev.amountMinor
        items.push({ title: rule.title, amountMinor: ev.amountMinor, kind: 'expense' })
        const isOffice =
          rule.kind === 'office_food' ||
          rule.kind === 'office_transport' ||
          rule.frequency === 'working_days'
        if (dateKey <= monthEndKey) {
          if (isOffice) remainingOfficeExpensesMinor += ev.amountMinor
          else upcomingFixedExpensesMinor += ev.amountMinor
        }
      }
    }

    const dueLoans = dueLoansByDate.get(dateKey) ?? []
    for (const dl of dueLoans) {
      expectedExpenseMinor += dl.amountMinor
      items.push({ title: dl.title, amountMinor: dl.amountMinor, kind: 'loan' })
      if (dateKey <= monthEndKey) upcomingLoanRepaymentsDueMinor += dl.amountMinor
    }

    runningBalance = runningBalance + expectedIncomeMinor - expectedExpenseMinor
    if (runningBalance < 0 && !shortageDate) {
      shortageDate = dateKey
    }
    if (dateKey === monthEndKey) {
      projectedMonthEndBalanceMinor = runningBalance
    }
    if (dateKey === nextSalaryDate) {
      projectedBalanceAtPaydayMinor = runningBalance
    }

    dailySeries.push({
      dateKey,
      projectedBalanceMinor: runningBalance,
      expectedIncomeMinor,
      expectedExpenseMinor,
      items,
    })
  }

  // Conservative safe-to-spend today: excludes unconfirmed future salary & lent repayments!
  let committedBeforePaydayMinor = 0
  const paydayCutoff = daysUntilSalary === 0 ? monthEndKey : addDaysToKey(nextSalaryDate, -1)
  for (const pt of dailySeries) {
    if (pt.dateKey > paydayCutoff) break
    committedBeforePaydayMinor += pt.expectedExpenseMinor
  }
  const effectiveDays = Math.max(1, diffDaysBetweenKeys(todayKey, paydayCutoff) + 1)
  const disposableBeforePayday =
    availableLiquidMinor - committedBeforePaydayMinor - plannedSavingsRemainingMinor
  const safeToSpendTodayMinor = Math.max(0, Math.floor(disposableBeforePayday / effectiveDays))

  return {
    todayKey,
    nextSalaryDate,
    daysUntilSalary,
    availableLiquidMinor,
    upcomingIncomeMinor,
    upcomingFixedExpensesMinor,
    remainingOfficeExpensesMinor,
    upcomingLoanRepaymentsDueMinor,
    plannedSavingsRemainingMinor,
    safeToSpendTodayMinor,
    projectedBalanceAtPaydayMinor,
    projectedMonthEndBalanceMinor,
    shortageDate,
    dailySeries,
  }
}

export function evaluatePurchaseAffordability(params: {
  forecast: ForecastSummary
  purchaseAmountMinor: number
  reserveBufferMinor?: number
}): {
  canAfford: boolean
  newAvailableMinor: number
  newMonthEndBalanceMinor: number
  newSafeToSpendMinor: number
  causesShortage: boolean
  shortageDateAfter: string | null
  recommendation: string
} {
  const { forecast, purchaseAmountMinor, reserveBufferMinor = 0 } = params
  const newAvailableMinor = forecast.availableLiquidMinor - purchaseAmountMinor
  const newMonthEndBalanceMinor = forecast.projectedMonthEndBalanceMinor - purchaseAmountMinor
  const days = Math.max(1, forecast.daysUntilSalary || 1)
  const newSafeToSpendMinor = Math.max(
    0,
    forecast.safeToSpendTodayMinor - Math.ceil(purchaseAmountMinor / days),
  )

  let shortageDateAfter: string | null = null
  for (const pt of forecast.dailySeries) {
    if (pt.projectedBalanceMinor - purchaseAmountMinor < reserveBufferMinor) {
      shortageDateAfter = pt.dateKey
      break
    }
  }

  const causesShortage = shortageDateAfter !== null
  const canAfford = !causesShortage && newAvailableMinor >= reserveBufferMinor

  const recommendation = canAfford
    ? 'Safe to purchase within your projected obligations and buffer.'
    : causesShortage
      ? `This purchase may drop your balance below your buffer on ${shortageDateAfter}. Consider waiting until after payday (${forecast.nextSalaryDate}).`
      : 'This purchase exceeds your current available balance.'

  return {
    canAfford,
    newAvailableMinor,
    newMonthEndBalanceMinor,
    newSafeToSpendMinor,
    causesShortage,
    shortageDateAfter,
    recommendation,
  }
}
