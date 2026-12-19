import type {
  CalendarException,
  RecurringOccurrence,
  RecurringRule,
  Transaction,
} from '../types/domain'
import { buildLedgerEntriesForTransaction } from './ledger'
import {
  addDaysToKey,
  diffDaysBetweenKeys,
  formatDateKey,
  generateId,
  getDayOfWeek,
  getDaysInMonth,
  getMonthRange,
  parseDateKey,
} from './utils'

const SKIP_EXCEPTION_KINDS = new Set(['holiday', 'vacation', 'sick_leave', 'wfh', 'skip'])

export function isWorkingDay(dateKey: string, workingDays: number[]): boolean {
  return workingDays.includes(getDayOfWeek(dateKey))
}

/**
 * Counts actual working days in a given YYYY-MM month, excluding global holiday/leave exceptions.
 */
export function countWorkingDaysInMonth(
  monthKey: string,
  workingDays: number[],
  exceptions: CalendarException[] = [],
): number {
  const { start, end } = getMonthRange(monthKey)
  const holidayDates = new Set(
    exceptions
      .filter((e) => !e.ruleId && SKIP_EXCEPTION_KINDS.has(e.kind))
      .map((e) => e.exceptionDate),
  )

  let count = 0
  let cursor = start
  while (cursor <= end) {
    if (isWorkingDay(cursor, workingDays) && !holidayDates.has(cursor)) {
      count += 1
    }
    cursor = addDaysToKey(cursor, 1)
  }
  return count
}

/**
 * Counts remaining working days from `fromDateKey` (inclusive) through `toDateKey` (inclusive).
 */
export function countRemainingWorkingDays(
  fromDateKey: string,
  toDateKey: string,
  workingDays: number[],
  exceptions: CalendarException[] = [],
): number {
  if (fromDateKey > toDateKey) return 0
  const holidayDates = new Set(
    exceptions
      .filter((e) => !e.ruleId && SKIP_EXCEPTION_KINDS.has(e.kind))
      .map((e) => e.exceptionDate),
  )
  let count = 0
  let cursor = fromDateKey
  while (cursor <= toDateKey) {
    if (isWorkingDay(cursor, workingDays) && !holidayDates.has(cursor)) {
      count += 1
    }
    cursor = addDaysToKey(cursor, 1)
  }
  return count
}

/**
 * Computes the next salary date on or after `todayKey`, clamping dayOfMonth to short months/leap years.
 */
export function getNextSalaryDate(todayKey: string, salaryDayOfMonth: number): string {
  const clampedDay = Math.max(1, Math.min(31, salaryDayOfMonth))
  const { year, month, day } = parseDateKey(todayKey)
  const thisMonthMax = getDaysInMonth(year, month)
  const thisMonthPayday = Math.min(clampedDay, thisMonthMax)

  if (day <= thisMonthPayday) {
    return formatDateKey(year, month, thisMonthPayday)
  }

  const nextMonth = month === 12 ? 1 : month + 1
  const nextYear = month === 12 ? year + 1 : year
  const nextMonthMax = getDaysInMonth(nextYear, nextMonth)
  return formatDateKey(nextYear, nextMonth, Math.min(clampedDay, nextMonthMax))
}

export function getDaysUntilNextSalary(todayKey: string, salaryDayOfMonth: number): {
  nextSalaryDate: string
  daysRemaining: number
} {
  const nextSalaryDate = getNextSalaryDate(todayKey, salaryDayOfMonth)
  return {
    nextSalaryDate,
    daysRemaining: Math.max(0, diffDaysBetweenKeys(todayKey, nextSalaryDate)),
  }
}

export function doesRuleMatchDate(
  rule: RecurringRule,
  dateKey: string,
  workingDays: number[],
): boolean {
  if (rule.status !== 'active') return false
  if (dateKey < rule.startDate) return false
  if (rule.endDate && dateKey > rule.endDate) return false

  const interval = Math.max(1, rule.interval || 1)

  switch (rule.frequency) {
    case 'daily': {
      const diff = diffDaysBetweenKeys(rule.startDate, dateKey)
      return diff >= 0 && diff % interval === 0
    }
    case 'working_days': {
      const allowed = rule.daysOfWeek && rule.daysOfWeek.length > 0 ? rule.daysOfWeek : workingDays
      return allowed.includes(getDayOfWeek(dateKey))
    }
    case 'weekly': {
      const dow = getDayOfWeek(dateKey)
      const allowed =
        rule.daysOfWeek && rule.daysOfWeek.length > 0
          ? rule.daysOfWeek
          : [getDayOfWeek(rule.startDate)]
      if (!allowed.includes(dow)) return false
      const diffWeeks = Math.floor(diffDaysBetweenKeys(rule.startDate, dateKey) / 7)
      return diffWeeks >= 0 && diffWeeks % interval === 0
    }
    case 'monthly': {
      const target = rule.dayOfMonth ?? parseDateKey(rule.startDate).day
      const cur = parseDateKey(dateKey)
      const maxDay = getDaysInMonth(cur.year, cur.month)
      const effectiveDay = Math.min(target, maxDay)
      if (cur.day !== effectiveDay) return false
      const start = parseDateKey(rule.startDate)
      const monthsDiff = (cur.year - start.year) * 12 + (cur.month - start.month)
      return monthsDiff >= 0 && monthsDiff % interval === 0
    }
    case 'yearly': {
      const start = parseDateKey(rule.startDate)
      const cur = parseDateKey(dateKey)
      if (cur.month !== start.month) return false
      const effectiveDay = Math.min(start.day, getDaysInMonth(cur.year, cur.month))
      if (cur.day !== effectiveDay) return false
      return (cur.year - start.year) % interval === 0
    }
  }
}

export interface EvaluatedOccurrence {
  rule: RecurringRule
  dateKey: string
  amountMinor: number
  skipped: boolean
  exception?: CalendarException
}

/**
 * Evaluates a single rule on a single date, applying global & rule-specific exceptions.
 */
export function evaluateRuleOnDate(
  rule: RecurringRule,
  dateKey: string,
  workingDays: number[],
  exceptions: CalendarException[],
): EvaluatedOccurrence | null {
  if (!doesRuleMatchDate(rule, dateKey, workingDays)) return null

  const ruleSpecific = exceptions.find(
    (e) => e.exceptionDate === dateKey && e.ruleId === rule.id,
  )
  const globalException = exceptions.find(
    (e) => e.exceptionDate === dateKey && !e.ruleId,
  )
  const effectiveException = ruleSpecific ?? globalException

  const isOfficeRule =
    rule.frequency === 'working_days' ||
    rule.kind === 'office_food' ||
    rule.kind === 'office_transport'

  if (effectiveException) {
    if (effectiveException.kind === 'override' && effectiveException.overrideAmountMinor !== null && effectiveException.overrideAmountMinor !== undefined) {
      return {
        rule,
        dateKey,
        amountMinor: Math.max(0, Math.round(effectiveException.overrideAmountMinor)),
        skipped: effectiveException.overrideAmountMinor === 0,
        exception: effectiveException,
      }
    }
    // Global holidays/vacation/sick/WFH skip office expenses & working_days rules;
    // rule-specific skip suppresses that rule only.
    if (SKIP_EXCEPTION_KINDS.has(effectiveException.kind)) {
      if (ruleSpecific || isOfficeRule) {
        return {
          rule,
          dateKey,
          amountMinor: rule.amountMinor,
          skipped: true,
          exception: effectiveException,
        }
      }
    }
  }

  return {
    rule,
    dateKey,
    amountMinor: rule.amountMinor,
    skipped: false,
  }
}

export function getRecurrenceIdempotencyKey(ruleId: string, dateKey: string): string {
  return `rec:${ruleId}:${dateKey}`
}

export interface CatchUpResult {
  newOccurrences: RecurringOccurrence[]
  newTransactions: Transaction[]
  newLedgerEntries: ReturnType<typeof buildLedgerEntriesForTransaction>
}

/**
 * Idempotent catch-up processor: generates missing occurrences (and auto-recorded
 * transactions/ledger entries for `auto` mode rules) up to `throughDateKey`.
 * Running this repeatedly never creates duplicate occurrences or transactions.
 */
export function runRecurrenceCatchUp(params: {
  rules: RecurringRule[]
  existingOccurrences: RecurringOccurrence[]
  existingTransactions: Transaction[]
  exceptions: CalendarException[]
  workingDays: number[]
  throughDateKey: string
  lookbackDays?: number
}): CatchUpResult {
  const {
    rules,
    existingOccurrences,
    existingTransactions,
    exceptions,
    workingDays,
    throughDateKey,
    lookbackDays = 62,
  } = params

  const existingOccKeys = new Set(
    existingOccurrences.map((o) => `${o.ruleId}:${o.occurrenceDate}`),
  )
  const existingTxKeys = new Set(
    existingTransactions.filter((t) => !t.deletedAt).map((t) => t.idempotencyKey),
  )

  const minDateKey = addDaysToKey(throughDateKey, -lookbackDays)
  const now = new Date().toISOString()

  const newOccurrences: RecurringOccurrence[] = []
  const newTransactions: Transaction[] = []
  const newLedgerEntries: ReturnType<typeof buildLedgerEntriesForTransaction> = []

  for (const rule of rules) {
    if (rule.status !== 'active') continue
    const startCursor = rule.startDate > minDateKey ? rule.startDate : minDateKey
    if (startCursor > throughDateKey) continue

    let cursor = startCursor
    while (cursor <= throughDateKey) {
      const occKey = `${rule.id}:${cursor}`
      if (!existingOccKeys.has(occKey)) {
        const evaluation = evaluateRuleOnDate(rule, cursor, workingDays, exceptions)
        if (evaluation) {
          const idempotencyKey = getRecurrenceIdempotencyKey(rule.id, cursor)

          if (evaluation.skipped) {
            newOccurrences.push({
              id: generateId('occ'),
              userId: rule.userId,
              ruleId: rule.id,
              occurrenceDate: cursor,
              amountMinor: evaluation.amountMinor,
              status: 'skipped',
              transactionId: null,
              createdAt: now,
              updatedAt: now,
            })
            existingOccKeys.add(occKey)
          } else if (rule.mode === 'auto') {
            if (!existingTxKeys.has(idempotencyKey)) {
              const tx: Transaction = {
                id: generateId('tx'),
                userId: rule.userId,
                idempotencyKey,
                type: rule.type,
                amountMinor: evaluation.amountMinor,
                feeMinor: 0,
                interestMinor: 0,
                accountId: rule.accountId,
                toAccountId: rule.toAccountId ?? null,
                categoryId: rule.categoryId ?? null,
                occurredAt: `${cursor}T09:00:00.000Z`,
                dateKey: cursor,
                payee: rule.payee ?? rule.title,
                notes: rule.notes ?? `Auto-recorded from ${rule.title}`,
                tags: ['recurring'],
                recurringRuleId: rule.id,
                isOfficeExpense:
                  rule.kind === 'office_food' || rule.kind === 'office_transport',
                createdAt: now,
                updatedAt: now,
              }
              const entries = buildLedgerEntriesForTransaction(tx)
              newTransactions.push(tx)
              newLedgerEntries.push(...entries)
              existingTxKeys.add(idempotencyKey)

              newOccurrences.push({
                id: generateId('occ'),
                userId: rule.userId,
                ruleId: rule.id,
                occurrenceDate: cursor,
                amountMinor: evaluation.amountMinor,
                status: 'confirmed',
                transactionId: tx.id,
                createdAt: now,
                updatedAt: now,
              })
              existingOccKeys.add(occKey)
            }
          } else if (rule.mode === 'pending') {
            newOccurrences.push({
              id: generateId('occ'),
              userId: rule.userId,
              ruleId: rule.id,
              occurrenceDate: cursor,
              amountMinor: evaluation.amountMinor,
              status: 'pending',
              transactionId: null,
              createdAt: now,
              updatedAt: now,
            })
            existingOccKeys.add(occKey)
          } else {
            // forecast-only rules are evaluated dynamically on the calendar & forecast engine
          }
        }
      }
      cursor = addDaysToKey(cursor, 1)
    }
  }

  return { newOccurrences, newTransactions, newLedgerEntries }
}
