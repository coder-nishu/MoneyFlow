import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core'

// Monetary amounts are strictly integer minor units (poisha): 1 BDT = 100 poisha.

export const users = pgTable('users', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  avatarUrl: text('avatar_url'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
})

export const userPreferences = pgTable('user_preferences', {
  userId: text('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  currency: text('currency').notNull().default('BDT'),
  language: text('language').notNull().default('en'),
  timezone: text('timezone').notNull().default('Asia/Dhaka'),
  dateFormat: text('date_format').notNull().default('dd MMM yyyy'),
  theme: text('theme').notNull().default('system'),
  workingDays: jsonb('working_days').$type<number[]>().notNull().default([1, 2, 3, 4, 5]),
  salaryDayOfMonth: integer('salary_day_of_month').notNull().default(1),
  salaryAmountMinor: bigint('salary_amount_minor', { mode: 'number' }).notNull().default(0),
  dailyTransportMinor: bigint('daily_transport_minor', { mode: 'number' }).notNull().default(0),
  dailyFoodMinor: bigint('daily_food_minor', { mode: 'number' }).notNull().default(0),
  onboardingCompleted: boolean('onboarding_completed').notNull().default(false),
  hideBalances: boolean('hide_balances').notNull().default(false),
  privacyLockEnabled: boolean('privacy_lock_enabled').notNull().default(false),
  privacyPinHash: text('privacy_pin_hash'),
  browserNotifications: boolean('browser_notifications').notNull().default(false),
  sheetsSpreadsheetId: text('sheets_spreadsheet_id'),
  sheetsBackupEnabled: boolean('sheets_backup_enabled').notNull().default(false),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
})

export const authAccounts = pgTable(
  'auth_accounts',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    provider: text('provider').notNull(),
    providerAccountId: text('provider_account_id').notNull(),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    scope: text('scope'),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('auth_accounts_provider_idx').on(table.provider, table.providerAccountId),
    index('auth_accounts_user_idx').on(table.userId),
  ],
)

export const authSessions = pgTable(
  'auth_sessions',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('auth_sessions_user_idx').on(table.userId),
    index('auth_sessions_expires_idx').on(table.expiresAt),
  ],
)

export const financialAccounts = pgTable(
  'financial_accounts',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    type: text('type').notNull(), // cash | bank | bkash | nagad | rocket | debit_card | credit_card | savings | custom
    currency: text('currency').notNull().default('BDT'),
    openingBalanceMinor: bigint('opening_balance_minor', { mode: 'number' }).notNull().default(0),
    institution: text('institution'),
    lastFour: text('last_four'),
    color: text('color').notNull().default('#0f766e'),
    creditLimitMinor: bigint('credit_limit_minor', { mode: 'number' }),
    includeInNetWorth: boolean('include_in_net_worth').notNull().default(true),
    archived: boolean('archived').notNull().default(false),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('financial_accounts_user_idx').on(table.userId)],
)

export const categories = pgTable(
  'categories',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    nameBn: text('name_bn'),
    kind: text('kind').notNull(), // income | expense | both
    parentId: text('parent_id'),
    icon: text('icon').notNull().default('tag'),
    color: text('color').notNull().default('#64748b'),
    essential: boolean('essential').notNull().default(true),
    archived: boolean('archived').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('categories_user_idx').on(table.userId)],
)

export const tags = pgTable(
  'tags',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    color: text('color').notNull().default('#64748b'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex('tags_user_name_idx').on(table.userId, table.name)],
)

export const transactions = pgTable(
  'transactions',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    idempotencyKey: text('idempotency_key').notNull(),
    type: text('type').notNull(),
    // income | expense | transfer | loan_given | loan_received | loan_repayment_paid | loan_repayment_received | refund | adjustment
    amountMinor: bigint('amount_minor', { mode: 'number' }).notNull(),
    feeMinor: bigint('fee_minor', { mode: 'number' }).notNull().default(0),
    interestMinor: bigint('interest_minor', { mode: 'number' }).notNull().default(0),
    accountId: text('account_id')
      .notNull()
      .references(() => financialAccounts.id, { onDelete: 'restrict' }),
    toAccountId: text('to_account_id').references(() => financialAccounts.id, {
      onDelete: 'restrict',
    }),
    categoryId: text('category_id').references(() => categories.id, { onDelete: 'set null' }),
    subcategory: text('subcategory'),
    occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull(),
    dateKey: text('date_key').notNull(), // YYYY-MM-DD in user's timezone
    payee: text('payee'),
    notes: text('notes'),
    tags: jsonb('tags').$type<string[]>().notNull().default([]),
    splits: jsonb('splits').$type<Array<{ categoryId: string; amountMinor: number; notes?: string }>>(),
    recurringRuleId: text('recurring_rule_id'),
    loanId: text('loan_id'),
    isOfficeExpense: boolean('is_office_expense').notNull().default(false),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('transactions_user_idempotency_idx').on(table.userId, table.idempotencyKey),
    index('transactions_user_date_idx').on(table.userId, table.dateKey),
    index('transactions_user_occurred_idx').on(table.userId, table.occurredAt),
    index('transactions_account_idx').on(table.accountId),
  ],
)

export const ledgerEntries = pgTable(
  'ledger_entries',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    transactionId: text('transaction_id')
      .notNull()
      .references(() => transactions.id, { onDelete: 'cascade' }),
    accountRef: text('account_ref').notNull(), // financial_accounts.id OR system:* nominal account
    accountId: text('account_id').references(() => financialAccounts.id, { onDelete: 'cascade' }),
    direction: text('direction').notNull(), // debit | credit
    amountMinor: bigint('amount_minor', { mode: 'number' }).notNull(),
    dateKey: text('date_key').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('ledger_entries_tx_idx').on(table.transactionId),
    index('ledger_entries_account_idx').on(table.accountId),
    index('ledger_entries_user_date_idx').on(table.userId, table.dateKey),
  ],
)

export const recurringRules = pgTable(
  'recurring_rules',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    type: text('type').notNull(), // income | expense | transfer
    amountMinor: bigint('amount_minor', { mode: 'number' }).notNull(),
    accountId: text('account_id')
      .notNull()
      .references(() => financialAccounts.id, { onDelete: 'restrict' }),
    toAccountId: text('to_account_id').references(() => financialAccounts.id, {
      onDelete: 'restrict',
    }),
    categoryId: text('category_id').references(() => categories.id, { onDelete: 'set null' }),
    frequency: text('frequency').notNull(), // daily | working_days | weekly | monthly | yearly
    dayOfMonth: integer('day_of_month'),
    daysOfWeek: jsonb('days_of_week').$type<number[]>(),
    interval: integer('interval').notNull().default(1),
    mode: text('mode').notNull().default('pending'), // auto | pending | forecast
    kind: text('kind').notNull().default('bill'), // salary | office_transport | office_food | rent | subscription | utility | bill | savings | other
    startDate: text('start_date').notNull(),
    endDate: text('end_date'),
    status: text('status').notNull().default('active'), // active | paused | cancelled
    payee: text('payee'),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('recurring_rules_user_status_idx').on(table.userId, table.status)],
)

export const recurringOccurrences = pgTable(
  'recurring_occurrences',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    ruleId: text('rule_id')
      .notNull()
      .references(() => recurringRules.id, { onDelete: 'cascade' }),
    occurrenceDate: text('occurrence_date').notNull(),
    amountMinor: bigint('amount_minor', { mode: 'number' }).notNull(),
    status: text('status').notNull(), // pending | confirmed | skipped | forecast
    transactionId: text('transaction_id').references(() => transactions.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('recurring_occ_rule_date_idx').on(table.ruleId, table.occurrenceDate),
    index('recurring_occ_user_date_idx').on(table.userId, table.occurrenceDate),
  ],
)

export const calendarExceptions = pgTable(
  'calendar_exceptions',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    exceptionDate: text('exception_date').notNull(),
    ruleId: text('rule_id').references(() => recurringRules.id, { onDelete: 'cascade' }),
    kind: text('kind').notNull(), // holiday | vacation | sick_leave | wfh | skip | override
    overrideAmountMinor: bigint('override_amount_minor', { mode: 'number' }),
    reason: text('reason'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('calendar_exceptions_user_date_idx').on(table.userId, table.exceptionDate),
  ],
)

export const contacts = pgTable(
  'contacts',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    phone: text('phone'),
    email: text('email'),
    relationship: text('relationship'),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('contacts_user_idx').on(table.userId)],
)

export const loans = pgTable(
  'loans',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    contactId: text('contact_id')
      .notNull()
      .references(() => contacts.id, { onDelete: 'restrict' }),
    direction: text('direction').notNull(), // lent | borrowed
    title: text('title').notNull(),
    principalMinor: bigint('principal_minor', { mode: 'number' }).notNull(),
    interestRatePct: integer('interest_rate_pct').notNull().default(0), // basis points e.g. 500 = 5.00%
    installmentCount: integer('installment_count'),
    accountId: text('account_id').references(() => financialAccounts.id, { onDelete: 'set null' }),
    startDate: text('start_date').notNull(),
    dueDate: text('due_date'),
    status: text('status').notNull().default('active'), // active | partially_paid | settled | written_off | cancelled
    writtenOffMinor: bigint('written_off_minor', { mode: 'number' }).notNull().default(0),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('loans_user_status_idx').on(table.userId, table.status)],
)

export const loanRepayments = pgTable(
  'loan_repayments',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    loanId: text('loan_id')
      .notNull()
      .references(() => loans.id, { onDelete: 'cascade' }),
    principalMinor: bigint('principal_minor', { mode: 'number' }).notNull(),
    interestMinor: bigint('interest_minor', { mode: 'number' }).notNull().default(0),
    feeMinor: bigint('fee_minor', { mode: 'number' }).notNull().default(0),
    accountId: text('account_id').references(() => financialAccounts.id, { onDelete: 'set null' }),
    transactionId: text('transaction_id').references(() => transactions.id, {
      onDelete: 'set null',
    }),
    paidAt: text('paid_at').notNull(),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('loan_repayments_loan_idx').on(table.loanId)],
)

export const budgets = pgTable(
  'budgets',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    categoryId: text('category_id').references(() => categories.id, { onDelete: 'cascade' }),
    period: text('period').notNull().default('monthly'), // weekly | monthly
    amountMinor: bigint('amount_minor', { mode: 'number' }).notNull(),
    rollover: boolean('rollover').notNull().default(false),
    alertThresholdPct: integer('alert_threshold_pct').notNull().default(80),
    active: boolean('active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('budgets_user_period_idx').on(table.userId, table.period)],
)

export const savingsGoals = pgTable(
  'savings_goals',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    category: text('category').notNull().default('custom'), // emergency | travel | electronics | education | purchase | custom
    targetMinor: bigint('target_minor', { mode: 'number' }).notNull(),
    targetDate: text('target_date'),
    priority: text('priority').notNull().default('medium'), // high | medium | low
    monthlyAllocationMinor: bigint('monthly_allocation_minor', { mode: 'number' })
      .notNull()
      .default(0),
    linkedAccountId: text('linked_account_id').references(() => financialAccounts.id, {
      onDelete: 'set null',
    }),
    color: text('color').notNull().default('#0284c7'),
    notes: text('notes'),
    completed: boolean('completed').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('savings_goals_user_idx').on(table.userId)],
)

export const goalAllocations = pgTable(
  'goal_allocations',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    goalId: text('goal_id')
      .notNull()
      .references(() => savingsGoals.id, { onDelete: 'cascade' }),
    amountMinor: bigint('amount_minor', { mode: 'number' }).notNull(), // positive=allocate, negative=withdraw
    allocatedAt: text('allocated_at').notNull(),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('goal_allocations_goal_idx').on(table.goalId)],
)

export const attachments = pgTable(
  'attachments',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    transactionId: text('transaction_id')
      .notNull()
      .references(() => transactions.id, { onDelete: 'cascade' }),
    fileName: text('file_name').notNull(),
    mimeType: text('mime_type').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    storageUrl: text('storage_url'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('attachments_tx_idx').on(table.transactionId)],
)

export const notifications = pgTable(
  'notifications',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    kind: text('kind').notNull(),
    title: text('title').notNull(),
    message: text('message').notNull(),
    severity: text('severity').notNull().default('info'), // info | warning | danger | success
    read: boolean('read').notNull().default(false),
    actionUrl: text('action_url'),
    dedupeKey: text('dedupe_key'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('notifications_user_created_idx').on(table.userId, table.createdAt),
    uniqueIndex('notifications_user_dedupe_idx').on(table.userId, table.dedupeKey),
  ],
)

export const backupRuns = pgTable(
  'backup_runs',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    destination: text('destination').notNull(), // google_sheets | json | csv
    status: text('status').notNull(), // success | failed | running
    recordCount: integer('record_count').notNull().default(0),
    targetRef: text('target_ref'),
    errorMessage: text('error_message'),
    startedAt: timestamp('started_at', { withTimezone: true }).defaultNow().notNull(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
  },
  (table) => [index('backup_runs_user_idx').on(table.userId, table.startedAt)],
)

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id'),
    metadata: jsonb('metadata').$type<Record<string, unknown>>(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('audit_logs_user_created_idx').on(table.userId, table.createdAt)],
)
