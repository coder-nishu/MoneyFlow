import type {
  Budget,
  Contact,
  FinancialAccount,
  GoalAllocation,
  Loan,
  LoanRepayment,
  MoneyFlowDataset,
  RecurringRule,
  SavingsGoal,
  Transaction,
} from '../types/domain'
import { createDefaultCategories, createDefaultPreferences, LOCAL_USER_ID } from './defaults'
import { buildLedgerEntriesForTransaction } from './ledger'
import { runRecurrenceCatchUp } from './recurrence'
import { addDaysToKey, generateId, getDateKeyInTimezone } from './utils'

/**
 * Generates a clearly-labeled sample dataset ONLY when the user explicitly clicks
 * "Explore with Sample Data" inside Onboarding or Settings. Never auto-loaded as real data.
 */
export function buildSampleDataset(userId = LOCAL_USER_ID): MoneyFlowDataset {
  const today = getDateKeyInTimezone(new Date(), 'Asia/Dhaka')
  const now = new Date().toISOString()

  const accounts: FinancialAccount[] = [
    {
      id: 'acc_sample_bank',
      userId,
      name: 'BRAC Bank',
      type: 'bank',
      currency: 'BDT',
      openingBalanceMinor: 1_850_000, // ৳18,500
      institution: 'BRAC Bank',
      lastFour: '4821',
      color: '#0284c7',
      includeInNetWorth: true,
      archived: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'acc_sample_cash',
      userId,
      name: 'Cash Wallet',
      type: 'cash',
      currency: 'BDT',
      openingBalanceMinor: 250_000, // ৳2,500
      color: '#16a34a',
      includeInNetWorth: true,
      archived: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'acc_sample_bkash',
      userId,
      name: 'bKash',
      type: 'bkash',
      currency: 'BDT',
      openingBalanceMinor: 640_000, // ৳6,400
      color: '#e11d48',
      includeInNetWorth: true,
      archived: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'acc_sample_savings',
      userId,
      name: 'Emergency DPS',
      type: 'savings',
      currency: 'BDT',
      openingBalanceMinor: 7_500_000, // ৳75,000
      institution: 'City Bank',
      color: '#059669',
      includeInNetWorth: true,
      archived: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'acc_sample_credit',
      userId,
      name: 'Visa Credit Card',
      type: 'credit_card',
      currency: 'BDT',
      openingBalanceMinor: -420_000, // -৳4,200 owed
      creditLimitMinor: 10_000_000,
      lastFour: '9012',
      color: '#be123c',
      includeInNetWorth: true,
      archived: false,
      createdAt: now,
      updatedAt: now,
    },
  ]

  const categories = createDefaultCategories(userId)

  const monthStart = `${today.slice(0, 7)}-01`
  const transactions: Transaction[] = [
    {
      id: generateId('tx'),
      userId,
      idempotencyKey: 'sample:salary-cur',
      type: 'income',
      amountMinor: 5_500_000, // ৳55,000
      feeMinor: 0,
      interestMinor: 0,
      accountId: 'acc_sample_bank',
      categoryId: 'cat_salary',
      occurredAt: `${monthStart}T09:00:00.000Z`,
      dateKey: monthStart,
      payee: 'Employer Payroll (Sample)',
      notes: 'Monthly salary (demo data)',
      tags: ['salary', 'sample'],
      isOfficeExpense: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: generateId('tx'),
      userId,
      idempotencyKey: 'sample:rent-cur',
      type: 'expense',
      amountMinor: 1_500_000, // ৳15,000
      feeMinor: 0,
      interestMinor: 0,
      accountId: 'acc_sample_bank',
      categoryId: 'cat_rent',
      occurredAt: `${addDaysToKey(monthStart, 2)}T10:00:00.000Z`,
      dateKey: addDaysToKey(monthStart, 2) <= today ? addDaysToKey(monthStart, 2) : today,
      payee: 'House Rent',
      notes: 'Monthly apartment rent',
      tags: ['rent', 'sample'],
      isOfficeExpense: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: generateId('tx'),
      userId,
      idempotencyKey: 'sample:groceries-1',
      type: 'expense',
      amountMinor: 320_000, // ৳3,200
      feeMinor: 0,
      interestMinor: 0,
      accountId: 'acc_sample_bkash',
      categoryId: 'cat_groceries',
      occurredAt: `${addDaysToKey(today, -3)}T18:00:00.000Z`,
      dateKey: addDaysToKey(today, -3),
      payee: 'Shwapno',
      notes: 'Weekly groceries',
      tags: ['groceries', 'sample'],
      isOfficeExpense: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: generateId('tx'),
      userId,
      idempotencyKey: 'sample:transfer-bkash',
      type: 'transfer',
      amountMinor: 500_000, // ৳5,000
      feeMinor: 0,
      interestMinor: 0,
      accountId: 'acc_sample_bank',
      toAccountId: 'acc_sample_bkash',
      categoryId: null,
      occurredAt: `${addDaysToKey(today, -5)}T12:00:00.000Z`,
      dateKey: addDaysToKey(today, -5),
      payee: 'Add Money to bKash',
      notes: 'Internal transfer',
      tags: ['sample'],
      isOfficeExpense: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: generateId('tx'),
      userId,
      idempotencyKey: 'sample:internet',
      type: 'expense',
      amountMinor: 120_000, // ৳1,200
      feeMinor: 0,
      interestMinor: 0,
      accountId: 'acc_sample_bkash',
      categoryId: 'cat_internet',
      occurredAt: `${addDaysToKey(today, -1)}T14:00:00.000Z`,
      dateKey: addDaysToKey(today, -1),
      payee: 'Broadband ISP',
      notes: 'Monthly home WiFi',
      tags: ['bill', 'sample'],
      isOfficeExpense: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: generateId('tx'),
      userId,
      idempotencyKey: 'sample:dinner',
      type: 'expense',
      amountMinor: 85_000, // ৳850
      feeMinor: 0,
      interestMinor: 0,
      accountId: 'acc_sample_credit',
      categoryId: 'cat_food',
      occurredAt: `${today}T13:30:00.000Z`,
      dateKey: today,
      payee: 'Takeout Lunch',
      notes: 'Team lunch',
      tags: ['food', 'sample'],
      isOfficeExpense: false,
      createdAt: now,
      updatedAt: now,
    },
  ]

  const ledgerEntries = transactions.flatMap((t) => buildLedgerEntriesForTransaction(t))

  const recurringRules: RecurringRule[] = [
    {
      id: 'rule_sample_salary',
      userId,
      title: 'Monthly Salary',
      type: 'income',
      amountMinor: 5_500_000,
      accountId: 'acc_sample_bank',
      categoryId: 'cat_salary',
      frequency: 'monthly',
      dayOfMonth: 1,
      interval: 1,
      mode: 'pending',
      kind: 'salary',
      startDate: monthStart,
      status: 'active',
      payee: 'Employer Payroll',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'rule_sample_commute',
      userId,
      title: 'Office Commute',
      type: 'expense',
      amountMinor: 12_000, // ৳120/day
      accountId: 'acc_sample_cash',
      categoryId: 'cat_office_transport',
      frequency: 'working_days',
      daysOfWeek: [1, 2, 3, 4, 5],
      interval: 1,
      mode: 'auto',
      kind: 'office_transport',
      startDate: addDaysToKey(today, -10),
      status: 'active',
      payee: 'Rickshaw / Bus',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'rule_sample_office_food',
      userId,
      title: 'Office Lunch',
      type: 'expense',
      amountMinor: 18_000, // ৳180/day
      accountId: 'acc_sample_bkash',
      categoryId: 'cat_office_food',
      frequency: 'working_days',
      daysOfWeek: [1, 2, 3, 4, 5],
      interval: 1,
      mode: 'pending',
      kind: 'office_food',
      startDate: addDaysToKey(today, -10),
      status: 'active',
      payee: 'Office Canteen',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'rule_sample_rent',
      userId,
      title: 'Apartment Rent',
      type: 'expense',
      amountMinor: 1_500_000,
      accountId: 'acc_sample_bank',
      categoryId: 'cat_rent',
      frequency: 'monthly',
      dayOfMonth: 5,
      interval: 1,
      mode: 'forecast',
      kind: 'rent',
      startDate: monthStart,
      status: 'active',
      payee: 'Landlord',
      createdAt: now,
      updatedAt: now,
    },
  ]

  const catchUp = runRecurrenceCatchUp({
    rules: recurringRules,
    existingOccurrences: [],
    existingTransactions: transactions,
    exceptions: [],
    workingDays: [1, 2, 3, 4, 5],
    throughDateKey: today,
  })

  const contacts: Contact[] = [
    { id: 'cnt_sample_1', userId, name: 'Rafiq Hasan', relationship: 'Colleague', phone: '01700-000001', createdAt: now, updatedAt: now },
    { id: 'cnt_sample_2', userId, name: 'Nusrat Jahan', relationship: 'Sister', phone: '01800-000002', createdAt: now, updatedAt: now },
  ]

  const loans: Loan[] = [
    {
      id: 'loan_sample_1',
      userId,
      contactId: 'cnt_sample_1',
      direction: 'lent',
      title: 'Emergency help (Sample)',
      principalMinor: 500_000, // ৳5,000
      interestRatePct: 0,
      accountId: 'acc_sample_bkash',
      startDate: addDaysToKey(today, -20),
      dueDate: addDaysToKey(today, 10),
      status: 'partially_paid',
      writtenOffMinor: 0,
      notes: 'Demo loan record',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'loan_sample_2',
      userId,
      contactId: 'cnt_sample_2',
      direction: 'borrowed',
      title: 'Laptop accessory (Sample)',
      principalMinor: 300_000, // ৳3,000
      interestRatePct: 0,
      accountId: 'acc_sample_bank',
      startDate: addDaysToKey(today, -12),
      dueDate: addDaysToKey(today, 15),
      status: 'active',
      writtenOffMinor: 0,
      notes: 'Demo debt record',
      createdAt: now,
      updatedAt: now,
    },
  ]

  const loanRepayments: LoanRepayment[] = [
    {
      id: 'rep_sample_1',
      userId,
      loanId: 'loan_sample_1',
      principalMinor: 200_000, // ৳2,000 repaid
      interestMinor: 0,
      feeMinor: 0,
      accountId: 'acc_sample_bkash',
      paidAt: addDaysToKey(today, -7),
      notes: 'First partial repayment',
      createdAt: now,
    },
  ]

  const budgets: Budget[] = [
    { id: 'bgt_sample_overall', userId, name: 'Overall Monthly Budget', categoryId: null, period: 'monthly', amountMinor: 4_000_000, rollover: false, alertThresholdPct: 80, active: true, createdAt: now, updatedAt: now },
    { id: 'bgt_sample_food', userId, name: 'Food & Office Food', categoryId: 'cat_food', period: 'monthly', amountMinor: 600_000, rollover: true, alertThresholdPct: 80, active: true, createdAt: now, updatedAt: now },
    { id: 'bgt_sample_transport', userId, name: 'Commute Budget', categoryId: 'cat_office_transport', period: 'monthly', amountMinor: 300_000, rollover: false, alertThresholdPct: 80, active: true, createdAt: now, updatedAt: now },
    { id: 'bgt_sample_groceries', userId, name: 'Groceries', categoryId: 'cat_groceries', period: 'monthly', amountMinor: 800_000, rollover: false, alertThresholdPct: 80, active: true, createdAt: now, updatedAt: now },
  ]

  const savingsGoals: SavingsGoal[] = [
    {
      id: 'goal_sample_1',
      userId,
      name: 'Emergency Fund',
      category: 'emergency',
      targetMinor: 20_000_000, // ৳2,00,000
      targetDate: addDaysToKey(today, 240),
      priority: 'high',
      monthlyAllocationMinor: 800_000,
      linkedAccountId: 'acc_sample_savings',
      color: '#059669',
      completed: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'goal_sample_2',
      userId,
      name: 'Cox’s Bazar Trip',
      category: 'travel',
      targetMinor: 3_000_000, // ৳30,000
      targetDate: addDaysToKey(today, 120),
      priority: 'medium',
      monthlyAllocationMinor: 300_000,
      color: '#0284c7',
      completed: false,
      createdAt: now,
      updatedAt: now,
    },
  ]

  const goalAllocations: GoalAllocation[] = [
    { id: 'ga_sample_1', userId, goalId: 'goal_sample_1', amountMinor: 7_500_000, allocatedAt: addDaysToKey(today, -15), notes: 'Existing emergency savings', createdAt: now },
    { id: 'ga_sample_2', userId, goalId: 'goal_sample_2', amountMinor: 900_000, allocatedAt: addDaysToKey(today, -5), notes: 'This month travel fund', createdAt: now },
  ]

  return {
    preferences: {
      ...createDefaultPreferences(userId),
      salaryAmountMinor: 5_500_000,
      salaryDayOfMonth: 1,
      dailyTransportMinor: 12_000,
      dailyFoodMinor: 18_000,
      onboardingCompleted: true,
    },
    accounts,
    categories,
    transactions: [...transactions, ...catchUp.newTransactions],
    ledgerEntries: [...ledgerEntries, ...catchUp.newLedgerEntries],
    recurringRules,
    recurringOccurrences: catchUp.newOccurrences,
    calendarExceptions: [],
    contacts,
    loans,
    loanRepayments,
    budgets,
    savingsGoals,
    goalAllocations,
    notifications: [
      {
        id: generateId('notif'),
        userId,
        kind: 'info',
        title: 'Sample dataset loaded',
        message: 'These are demo records so you can explore MoneyFlow. Reset anytime in Settings.',
        severity: 'info',
        read: false,
        createdAt: now,
      },
    ],
    backupRuns: [],
  }
}
