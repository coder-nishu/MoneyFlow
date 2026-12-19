export type AccountType =
  | 'cash'
  | 'bank'
  | 'bkash'
  | 'nagad'
  | 'rocket'
  | 'debit_card'
  | 'credit_card'
  | 'savings'
  | 'custom'

export type CategoryKind = 'income' | 'expense' | 'both'

export type TransactionType =
  | 'income'
  | 'expense'
  | 'transfer'
  | 'loan_given'
  | 'loan_received'
  | 'loan_repayment_paid'
  | 'loan_repayment_received'
  | 'refund'
  | 'adjustment'

export type LedgerDirection = 'debit' | 'credit'

export type RecurrenceFrequency =
  | 'daily'
  | 'working_days'
  | 'weekly'
  | 'monthly'
  | 'yearly'

export type RecurrenceMode = 'auto' | 'pending' | 'forecast'

export type RecurrenceKind =
  | 'salary'
  | 'office_transport'
  | 'office_food'
  | 'rent'
  | 'subscription'
  | 'utility'
  | 'bill'
  | 'savings'
  | 'other'

export type RecurrenceStatus = 'active' | 'paused' | 'cancelled'

export type OccurrenceStatus = 'pending' | 'confirmed' | 'skipped' | 'forecast'

export type ExceptionKind =
  | 'holiday'
  | 'vacation'
  | 'sick_leave'
  | 'wfh'
  | 'skip'
  | 'override'

export type LoanDirection = 'lent' | 'borrowed'

export type LoanStatus =
  | 'active'
  | 'partially_paid'
  | 'settled'
  | 'written_off'
  | 'cancelled'

export type BudgetPeriod = 'weekly' | 'monthly'

export type GoalCategory =
  | 'emergency'
  | 'travel'
  | 'electronics'
  | 'education'
  | 'purchase'
  | 'custom'

export type GoalPriority = 'high' | 'medium' | 'low'

export type ThemeMode = 'light' | 'dark' | 'system'

export type LanguageCode = 'en' | 'bn'

export type NotificationSeverity = 'info' | 'warning' | 'danger' | 'success'

export interface UserPreferences {
  userId: string
  currency: string
  language: LanguageCode
  timezone: string
  dateFormat: string
  theme: ThemeMode
  workingDays: number[] // 0=Sun..6=Sat; default [1,2,3,4,5] Mon-Fri
  salaryDayOfMonth: number // 1-31
  salaryAmountMinor: number
  dailyTransportMinor: number
  dailyFoodMinor: number
  onboardingCompleted: boolean
  hideBalances: boolean
  privacyLockEnabled: boolean
  privacyPinHash: string | null
  browserNotifications: boolean
  sheetsSpreadsheetId: string | null
  sheetsBackupEnabled: boolean
  updatedAt: string
}

export interface FinancialAccount {
  id: string
  userId: string
  name: string
  type: AccountType
  currency: string
  openingBalanceMinor: number
  institution?: string | null
  lastFour?: string | null
  color: string
  creditLimitMinor?: number | null
  includeInNetWorth: boolean
  archived: boolean
  notes?: string | null
  createdAt: string
  updatedAt: string
}

export interface Category {
  id: string
  userId: string
  name: string
  nameBn?: string | null
  kind: CategoryKind
  parentId?: string | null
  icon: string
  color: string
  essential: boolean
  archived: boolean
  createdAt: string
  updatedAt: string
}

export interface TransactionSplit {
  categoryId: string
  amountMinor: number
  notes?: string
}

export interface Transaction {
  id: string
  userId: string
  idempotencyKey: string
  type: TransactionType
  amountMinor: number
  feeMinor: number
  interestMinor: number
  accountId: string
  toAccountId?: string | null
  categoryId?: string | null
  subcategory?: string | null
  occurredAt: string
  dateKey: string // YYYY-MM-DD in user timezone
  payee?: string | null
  notes?: string | null
  tags: string[]
  splits?: TransactionSplit[] | null
  recurringRuleId?: string | null
  loanId?: string | null
  isOfficeExpense: boolean
  receiptName?: string | null
  deletedAt?: string | null
  createdAt: string
  updatedAt: string
}

export interface LedgerEntry {
  id: string
  userId: string
  transactionId: string
  accountRef: string // account id or system:*
  accountId?: string | null
  direction: LedgerDirection
  amountMinor: number
  dateKey: string
  createdAt: string
}

export interface RecurringRule {
  id: string
  userId: string
  title: string
  type: 'income' | 'expense' | 'transfer'
  amountMinor: number
  accountId: string
  toAccountId?: string | null
  categoryId?: string | null
  frequency: RecurrenceFrequency
  dayOfMonth?: number | null
  daysOfWeek?: number[] | null
  interval: number
  mode: RecurrenceMode
  kind: RecurrenceKind
  startDate: string
  endDate?: string | null
  status: RecurrenceStatus
  payee?: string | null
  notes?: string | null
  createdAt: string
  updatedAt: string
}

export interface RecurringOccurrence {
  id: string
  userId: string
  ruleId: string
  occurrenceDate: string
  amountMinor: number
  status: OccurrenceStatus
  transactionId?: string | null
  createdAt: string
  updatedAt: string
}

export interface CalendarException {
  id: string
  userId: string
  exceptionDate: string
  ruleId?: string | null
  kind: ExceptionKind
  overrideAmountMinor?: number | null
  reason?: string | null
  createdAt: string
}

export interface Contact {
  id: string
  userId: string
  name: string
  phone?: string | null
  email?: string | null
  relationship?: string | null
  notes?: string | null
  createdAt: string
  updatedAt: string
}

export interface Loan {
  id: string
  userId: string
  contactId: string
  direction: LoanDirection
  title: string
  principalMinor: number
  interestRatePct: number // basis points: 500 = 5%
  installmentCount?: number | null
  accountId?: string | null
  startDate: string
  dueDate?: string | null
  status: LoanStatus
  writtenOffMinor: number
  notes?: string | null
  createdAt: string
  updatedAt: string
}

export interface LoanRepayment {
  id: string
  userId: string
  loanId: string
  principalMinor: number
  interestMinor: number
  feeMinor: number
  accountId?: string | null
  transactionId?: string | null
  paidAt: string
  notes?: string | null
  createdAt: string
}

export interface Budget {
  id: string
  userId: string
  name: string
  categoryId?: string | null // null = overall budget
  period: BudgetPeriod
  amountMinor: number
  rollover: boolean
  alertThresholdPct: number
  active: boolean
  createdAt: string
  updatedAt: string
}

export interface SavingsGoal {
  id: string
  userId: string
  name: string
  category: GoalCategory
  targetMinor: number
  targetDate?: string | null
  priority: GoalPriority
  monthlyAllocationMinor: number
  linkedAccountId?: string | null
  color: string
  notes?: string | null
  completed: boolean
  createdAt: string
  updatedAt: string
}

export interface GoalAllocation {
  id: string
  userId: string
  goalId: string
  amountMinor: number
  allocatedAt: string
  notes?: string | null
  createdAt: string
}

export interface AppNotification {
  id: string
  userId: string
  kind: string
  title: string
  message: string
  severity: NotificationSeverity
  read: boolean
  actionUrl?: string | null
  dedupeKey?: string | null
  createdAt: string
}

export interface BackupRun {
  id: string
  userId: string
  destination: 'google_sheets' | 'json' | 'csv'
  status: 'success' | 'failed' | 'running'
  recordCount: number
  targetRef?: string | null
  errorMessage?: string | null
  startedAt: string
  completedAt?: string | null
}

export type SyncEntity =
  | 'preferences'
  | 'accounts'
  | 'categories'
  | 'transactions'
  | 'ledgerEntries'
  | 'recurringRules'
  | 'recurringOccurrences'
  | 'calendarExceptions'
  | 'contacts'
  | 'loans'
  | 'loanRepayments'
  | 'budgets'
  | 'savingsGoals'
  | 'goalAllocations'
  | 'notifications'

export interface SyncMutation {
  id: string
  userId: string
  entity: SyncEntity
  action: 'upsert' | 'delete'
  recordId: string
  payload?: Record<string, unknown>
  createdAt: string
  attempts: number
}

export interface MoneyFlowDataset {
  preferences: UserPreferences
  accounts: FinancialAccount[]
  categories: Category[]
  transactions: Transaction[]
  ledgerEntries: LedgerEntry[]
  recurringRules: RecurringRule[]
  recurringOccurrences: RecurringOccurrence[]
  calendarExceptions: CalendarException[]
  contacts: Contact[]
  loans: Loan[]
  loanRepayments: LoanRepayment[]
  budgets: Budget[]
  savingsGoals: SavingsGoal[]
  goalAllocations: GoalAllocation[]
  notifications: AppNotification[]
  backupRuns: BackupRun[]
}

export interface AuthUser {
  id: string
  email: string
  name: string
  avatarUrl: string | null
}

export const SYSTEM_ACCOUNTS = {
  INCOME: 'system:income',
  EXPENSE: 'system:expense',
  EQUITY: 'system:equity',
  LOAN_RECEIVABLE: 'system:loan_receivable',
  LOAN_PAYABLE: 'system:loan_payable',
  INTEREST_INCOME: 'system:interest_income',
  INTEREST_EXPENSE: 'system:interest_expense',
  WRITE_OFF: 'system:write_off',
} as const
