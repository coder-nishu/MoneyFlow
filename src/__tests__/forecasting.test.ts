import { describe, expect, it } from 'vitest'
import { buildForecast, evaluatePurchaseAffordability } from '../lib/forecasting'
import type { Loan, RecurringRule } from '../types/domain'

const now = '2026-12-01T00:00:00.000Z'

describe('deterministic financial forecasting', () => {
  it('excludes unconfirmed future salary & lent repayments from safe-to-spend', () => {
    const rules: RecurringRule[] = [
      {
        id: 'sal',
        userId: 'u1',
        title: 'Salary',
        type: 'income',
        amountMinor: 5_000_000,
        accountId: 'bank',
        frequency: 'monthly',
        dayOfMonth: 1,
        interval: 1,
        mode: 'forecast',
        kind: 'salary',
        startDate: '2026-12-01',
        status: 'active',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'rent',
        userId: 'u1',
        title: 'Rent',
        type: 'expense',
        amountMinor: 1_000_000,
        accountId: 'bank',
        frequency: 'monthly',
        dayOfMonth: 25,
        interval: 1,
        mode: 'forecast',
        kind: 'rent',
        startDate: '2026-12-01',
        status: 'active',
        createdAt: now,
        updatedAt: now,
      },
    ]

    const lentLoan: Loan = {
      id: 'lent1',
      userId: 'u1',
      contactId: 'c1',
      direction: 'lent',
      title: 'Uncertain repayment',
      principalMinor: 500_000,
      interestRatePct: 0,
      startDate: '2026-12-01',
      dueDate: '2026-12-22',
      status: 'active',
      writtenOffMinor: 0,
      createdAt: now,
      updatedAt: now,
    }

    const forecast = buildForecast({
      todayKey: '2026-12-20',
      availableLiquidMinor: 2_200_000, // ৳22,000
      salaryDayOfMonth: 1,
      workingDays: [1, 2, 3, 4, 5],
      rules,
      occurrences: [],
      exceptions: [],
      loans: [lentLoan],
      loanRepayments: [],
      savingsGoals: [],
      goalAllocations: [],
    })

    // 22,000 available - 10,000 rent = 12,000 over 12 days (Dec 20..Dec 31) = 1,000/day
    expect(forecast.daysUntilSalary).toBe(12)
    expect(forecast.safeToSpendTodayMinor).toBe(100_000)

    const cantAfford = evaluatePurchaseAffordability({
      forecast,
      purchaseAmountMinor: 1_500_000,
      reserveBufferMinor: 200_000,
    })
    expect(cantAfford.canAfford).toBe(false)
    expect(cantAfford.causesShortage).toBe(true)

    const canAfford = evaluatePurchaseAffordability({
      forecast,
      purchaseAmountMinor: 500_000,
      reserveBufferMinor: 200_000,
    })
    expect(canAfford.canAfford).toBe(true)
  })
})
