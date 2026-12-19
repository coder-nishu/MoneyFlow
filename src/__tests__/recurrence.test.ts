import { describe, expect, it } from 'vitest'
import {
  countWorkingDaysInMonth,
  evaluateRuleOnDate,
  getNextSalaryDate,
  runRecurrenceCatchUp,
} from '../lib/recurrence'
import type { CalendarException, RecurringRule } from '../types/domain'

const now = '2026-12-01T00:00:00.000Z'
const MON_FRI = [1, 2, 3, 4, 5]

describe('recurrence engine & working days', () => {
  it('calculates actual working days across normal & leap-year February', () => {
    // Feb 2024 had 29 days (leap year) -> 21 Mon-Fri weekdays
    expect(countWorkingDaysInMonth('2024-02', MON_FRI)).toBe(21)
    // Feb 2025 had 28 days -> 20 Mon-Fri weekdays
    expect(countWorkingDaysInMonth('2025-02', MON_FRI)).toBe(20)
    // Dec 2026 has 23 Mon-Fri weekdays
    expect(countWorkingDaysInMonth('2026-12', MON_FRI)).toBe(23)
  })

  it('clamps monthly salary day to short months and leap years', () => {
    expect(getNextSalaryDate('2024-02-01', 31)).toBe('2024-02-29')
    expect(getNextSalaryDate('2025-02-01', 31)).toBe('2025-02-28')
    expect(getNextSalaryDate('2026-12-19', 1)).toBe('2027-01-01')
  })

  it('skips holidays/leave and applies one-time amount overrides', () => {
    const rule: RecurringRule = {
      id: 'commute',
      userId: 'u1',
      title: 'Office Commute',
      type: 'expense',
      amountMinor: 12000,
      accountId: 'cash',
      frequency: 'working_days',
      daysOfWeek: MON_FRI,
      interval: 1,
      mode: 'auto',
      kind: 'office_transport',
      startDate: '2026-12-01',
      status: 'active',
      createdAt: now,
      updatedAt: now,
    }
    const exceptions: CalendarException[] = [
      { id: 'e1', userId: 'u1', exceptionDate: '2026-12-16', kind: 'holiday', reason: 'Victory Day', createdAt: now },
      { id: 'e2', userId: 'u1', exceptionDate: '2026-12-17', ruleId: 'commute', kind: 'override', overrideAmountMinor: 25000, createdAt: now },
    ]
    const holidayEval = evaluateRuleOnDate(rule, '2026-12-16', MON_FRI, exceptions)
    expect(holidayEval?.skipped).toBe(true)

    const overrideEval = evaluateRuleOnDate(rule, '2026-12-17', MON_FRI, exceptions)
    expect(overrideEval?.skipped).toBe(false)
    expect(overrideEval?.amountMinor).toBe(25000)
  })

  it('is strictly idempotent on repeated catch-up runs', () => {
    const rule: RecurringRule = {
      id: 'food',
      userId: 'u1',
      title: 'Office Food',
      type: 'expense',
      amountMinor: 18000,
      accountId: 'cash',
      frequency: 'working_days',
      daysOfWeek: MON_FRI,
      interval: 1,
      mode: 'auto',
      kind: 'office_food',
      startDate: '2026-12-01',
      status: 'active',
      createdAt: now,
      updatedAt: now,
    }
    const first = runRecurrenceCatchUp({
      rules: [rule],
      existingOccurrences: [],
      existingTransactions: [],
      exceptions: [],
      workingDays: MON_FRI,
      throughDateKey: '2026-12-10',
    })
    // Dec 1–10 2026 weekdays: 1,2,3,4,7,8,9,10 = 8 days
    expect(first.newOccurrences.length).toBe(8)
    expect(first.newTransactions.length).toBe(8)

    const second = runRecurrenceCatchUp({
      rules: [rule],
      existingOccurrences: first.newOccurrences,
      existingTransactions: first.newTransactions,
      exceptions: [],
      workingDays: MON_FRI,
      throughDateKey: '2026-12-10',
    })
    expect(second.newOccurrences.length).toBe(0)
    expect(second.newTransactions.length).toBe(0)
  })
})
