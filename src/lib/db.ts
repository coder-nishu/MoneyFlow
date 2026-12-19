import Dexie, { type EntityTable } from 'dexie'
import type {
  AppNotification,
  BackupRun,
  Budget,
  CalendarException,
  Category,
  Contact,
  FinancialAccount,
  GoalAllocation,
  LedgerEntry,
  Loan,
  LoanRepayment,
  MoneyFlowDataset,
  RecurringOccurrence,
  RecurringRule,
  SavingsGoal,
  SyncMutation,
  Transaction,
  UserPreferences,
} from '../types/domain'
import { createEmptyDataset, LOCAL_USER_ID } from './defaults'

export class MoneyFlowDatabase extends Dexie {
  preferences!: EntityTable<UserPreferences, 'userId'>
  accounts!: EntityTable<FinancialAccount, 'id'>
  categories!: EntityTable<Category, 'id'>
  transactions!: EntityTable<Transaction, 'id'>
  ledgerEntries!: EntityTable<LedgerEntry, 'id'>
  recurringRules!: EntityTable<RecurringRule, 'id'>
  recurringOccurrences!: EntityTable<RecurringOccurrence, 'id'>
  calendarExceptions!: EntityTable<CalendarException, 'id'>
  contacts!: EntityTable<Contact, 'id'>
  loans!: EntityTable<Loan, 'id'>
  loanRepayments!: EntityTable<LoanRepayment, 'id'>
  budgets!: EntityTable<Budget, 'id'>
  savingsGoals!: EntityTable<SavingsGoal, 'id'>
  goalAllocations!: EntityTable<GoalAllocation, 'id'>
  notifications!: EntityTable<AppNotification, 'id'>
  backupRuns!: EntityTable<BackupRun, 'id'>
  syncQueue!: EntityTable<SyncMutation, 'id'>

  constructor() {
    super('moneyflow_db_v1')
    this.version(1).stores({
      preferences: 'userId',
      accounts: 'id, userId, type, archived',
      categories: 'id, userId, kind, archived',
      transactions: 'id, userId, idempotencyKey, dateKey, accountId, categoryId, type, [userId+idempotencyKey]',
      ledgerEntries: 'id, userId, transactionId, accountId, dateKey',
      recurringRules: 'id, userId, status, frequency',
      recurringOccurrences: 'id, userId, ruleId, occurrenceDate, status, [ruleId+occurrenceDate]',
      calendarExceptions: 'id, userId, exceptionDate, ruleId',
      contacts: 'id, userId, name',
      loans: 'id, userId, contactId, direction, status, dueDate',
      loanRepayments: 'id, userId, loanId, paidAt',
      budgets: 'id, userId, categoryId, period, active',
      savingsGoals: 'id, userId, completed, priority',
      goalAllocations: 'id, userId, goalId, allocatedAt',
      notifications: 'id, userId, read, dedupeKey, createdAt',
      backupRuns: 'id, userId, startedAt',
      syncQueue: 'id, userId, entity, createdAt',
    })
  }
}

export const db = new MoneyFlowDatabase()

export async function loadUserDataset(userId = LOCAL_USER_ID): Promise<MoneyFlowDataset> {
  const [
    prefs,
    accounts,
    categories,
    transactions,
    ledgerEntries,
    recurringRules,
    recurringOccurrences,
    calendarExceptions,
    contacts,
    loans,
    loanRepayments,
    budgets,
    savingsGoals,
    goalAllocations,
    notifications,
    backupRuns,
  ] = await Promise.all([
    db.preferences.get(userId),
    db.accounts.where('userId').equals(userId).toArray(),
    db.categories.where('userId').equals(userId).toArray(),
    db.transactions.where('userId').equals(userId).toArray(),
    db.ledgerEntries.where('userId').equals(userId).toArray(),
    db.recurringRules.where('userId').equals(userId).toArray(),
    db.recurringOccurrences.where('userId').equals(userId).toArray(),
    db.calendarExceptions.where('userId').equals(userId).toArray(),
    db.contacts.where('userId').equals(userId).toArray(),
    db.loans.where('userId').equals(userId).toArray(),
    db.loanRepayments.where('userId').equals(userId).toArray(),
    db.budgets.where('userId').equals(userId).toArray(),
    db.savingsGoals.where('userId').equals(userId).toArray(),
    db.goalAllocations.where('userId').equals(userId).toArray(),
    db.notifications.where('userId').equals(userId).toArray(),
    db.backupRuns.where('userId').equals(userId).toArray(),
  ])

  const defaults = createEmptyDataset(userId)
  if (!prefs) {
    await db.preferences.put(defaults.preferences)
  }
  const finalCategories = categories.length > 0 ? categories : defaults.categories
  if (categories.length === 0) {
    await db.categories.bulkPut(defaults.categories)
  }

  return {
    preferences: prefs ?? defaults.preferences,
    accounts,
    categories: finalCategories,
    transactions: transactions.filter((t) => !t.deletedAt),
    ledgerEntries,
    recurringRules,
    recurringOccurrences,
    calendarExceptions,
    contacts,
    loans,
    loanRepayments,
    budgets,
    savingsGoals,
    goalAllocations,
    notifications: notifications.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    backupRuns: backupRuns.sort((a, b) => b.startedAt.localeCompare(a.startedAt)),
  }
}

export async function clearUserData(userId: string): Promise<void> {
  await db.transaction(
    'rw',
    [
      db.preferences,
      db.accounts,
      db.categories,
      db.transactions,
      db.ledgerEntries,
      db.recurringRules,
      db.recurringOccurrences,
      db.calendarExceptions,
      db.contacts,
      db.loans,
      db.loanRepayments,
      db.budgets,
      db.savingsGoals,
      db.goalAllocations,
      db.notifications,
      db.backupRuns,
      db.syncQueue,
    ],
    async () => {
      await Promise.all([
        db.preferences.delete(userId),
        db.accounts.where('userId').equals(userId).delete(),
        db.categories.where('userId').equals(userId).delete(),
        db.transactions.where('userId').equals(userId).delete(),
        db.ledgerEntries.where('userId').equals(userId).delete(),
        db.recurringRules.where('userId').equals(userId).delete(),
        db.recurringOccurrences.where('userId').equals(userId).delete(),
        db.calendarExceptions.where('userId').equals(userId).delete(),
        db.contacts.where('userId').equals(userId).delete(),
        db.loans.where('userId').equals(userId).delete(),
        db.loanRepayments.where('userId').equals(userId).delete(),
        db.budgets.where('userId').equals(userId).delete(),
        db.savingsGoals.where('userId').equals(userId).delete(),
        db.goalAllocations.where('userId').equals(userId).delete(),
        db.notifications.where('userId').equals(userId).delete(),
        db.backupRuns.where('userId').equals(userId).delete(),
        db.syncQueue.where('userId').equals(userId).delete(),
      ])
    },
  )
}

export async function replaceUserDataset(userId: string, dataset: MoneyFlowDataset): Promise<void> {
  await clearUserData(userId)
  await db.transaction(
    'rw',
    [
      db.preferences,
      db.accounts,
      db.categories,
      db.transactions,
      db.ledgerEntries,
      db.recurringRules,
      db.recurringOccurrences,
      db.calendarExceptions,
      db.contacts,
      db.loans,
      db.loanRepayments,
      db.budgets,
      db.savingsGoals,
      db.goalAllocations,
      db.notifications,
      db.backupRuns,
    ],
    async () => {
      await db.preferences.put({ ...dataset.preferences, userId })
      if (dataset.accounts.length) await db.accounts.bulkPut(dataset.accounts.map((x) => ({ ...x, userId })))
      if (dataset.categories.length) await db.categories.bulkPut(dataset.categories.map((x) => ({ ...x, userId })))
      if (dataset.transactions.length) await db.transactions.bulkPut(dataset.transactions.map((x) => ({ ...x, userId })))
      if (dataset.ledgerEntries.length) await db.ledgerEntries.bulkPut(dataset.ledgerEntries.map((x) => ({ ...x, userId })))
      if (dataset.recurringRules.length) await db.recurringRules.bulkPut(dataset.recurringRules.map((x) => ({ ...x, userId })))
      if (dataset.recurringOccurrences.length) await db.recurringOccurrences.bulkPut(dataset.recurringOccurrences.map((x) => ({ ...x, userId })))
      if (dataset.calendarExceptions.length) await db.calendarExceptions.bulkPut(dataset.calendarExceptions.map((x) => ({ ...x, userId })))
      if (dataset.contacts.length) await db.contacts.bulkPut(dataset.contacts.map((x) => ({ ...x, userId })))
      if (dataset.loans.length) await db.loans.bulkPut(dataset.loans.map((x) => ({ ...x, userId })))
      if (dataset.loanRepayments.length) await db.loanRepayments.bulkPut(dataset.loanRepayments.map((x) => ({ ...x, userId })))
      if (dataset.budgets.length) await db.budgets.bulkPut(dataset.budgets.map((x) => ({ ...x, userId })))
      if (dataset.savingsGoals.length) await db.savingsGoals.bulkPut(dataset.savingsGoals.map((x) => ({ ...x, userId })))
      if (dataset.goalAllocations.length) await db.goalAllocations.bulkPut(dataset.goalAllocations.map((x) => ({ ...x, userId })))
      if (dataset.notifications.length) await db.notifications.bulkPut(dataset.notifications.map((x) => ({ ...x, userId })))
      if (dataset.backupRuns.length) await db.backupRuns.bulkPut(dataset.backupRuns.map((x) => ({ ...x, userId })))
    },
  )
}
