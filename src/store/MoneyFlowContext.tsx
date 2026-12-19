import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { toast } from 'sonner'
import { clearUserData, db, loadUserDataset, replaceUserDataset } from '../lib/db'
import { createEmptyDataset, LOCAL_USER_ID } from '../lib/defaults'
import { buildForecast, type ForecastSummary } from '../lib/forecasting'
import { getTranslations } from '../lib/i18n'
import { generateInsights, type FinancialInsight } from '../lib/insights'
import {
  assertLedgerBalanced,
  buildLedgerEntriesForTransaction,
  computeAccountBalances,
  computeNetWorthSummary,
} from '../lib/ledger'
import { runRecurrenceCatchUp } from '../lib/recurrence'
import { buildSampleDataset } from '../lib/sample-data'
import {
  checkServerHealth,
  enqueueSyncMutation,
  fetchCurrentUser,
  flushSyncQueue,
  getPendingSyncCount,
  squashPendingUpserts,
  type HealthResponse,
} from '../lib/sync'
import { generateId, getDateKeyInTimezone } from '../lib/utils'
import type {
  AppNotification,
  AuthUser,
  BackupRun,
  Budget,
  CalendarException,
  Category,
  Contact,
  FinancialAccount,
  GoalAllocation,
  Loan,
  LoanRepayment,
  MoneyFlowDataset,
  RecurringOccurrence,
  RecurringRule,
  SavingsGoal,
  Transaction,
  UserPreferences,
} from '../types/domain'

export interface NewTransactionInput {
  type: Transaction['type']
  amountMinor: number
  feeMinor?: number
  interestMinor?: number
  accountId: string
  toAccountId?: string | null
  categoryId?: string | null
  subcategory?: string | null
  dateKey: string
  occurredAt?: string
  payee?: string | null
  notes?: string | null
  tags?: string[]
  splits?: Transaction['splits']
  recurringRuleId?: string | null
  loanId?: string | null
  isOfficeExpense?: boolean
  receiptName?: string | null
  idempotencyKey?: string
}

interface MoneyFlowContextValue {
  ready: boolean
  userId: string
  authUser: AuthUser | null
  health: HealthResponse | null
  mode: 'local' | 'cloud'
  isOnline: boolean
  pendingSyncCount: number
  isSyncing: boolean
  locked: boolean
  unlockApp: () => void
  lockApp: () => void
  dataset: MoneyFlowDataset
  t: ReturnType<typeof getTranslations>
  todayKey: string
  accountBalances: Map<string, number>
  netWorth: ReturnType<typeof computeNetWorthSummary>
  forecast: ForecastSummary
  insights: FinancialInsight[]
  unreadNotificationCount: number
  isDemoData: boolean
  quickEntryOpen: boolean
  setQuickEntryOpen: (open: boolean) => void
  // Actions
  refreshFromStorage: () => Promise<void>
  syncNow: () => Promise<void>
  signOut: () => Promise<void>
  updatePreferences: (patch: Partial<UserPreferences>) => Promise<void>
  loadSampleData: () => Promise<void>
  resetAllData: () => Promise<void>
  importFullDataset: (data: MoneyFlowDataset) => Promise<void>
  // Accounts
  upsertAccount: (account: Omit<FinancialAccount, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<FinancialAccount>
  deleteAccount: (id: string) => Promise<void>
  reconcileAccount: (accountId: string, actualBalanceMinor: number, notes?: string) => Promise<void>
  // Categories
  upsertCategory: (cat: Omit<Category, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<Category>
  deleteCategory: (id: string) => Promise<void>
  // Transactions
  createTransaction: (input: NewTransactionInput) => Promise<Transaction | null>
  updateTransaction: (tx: Transaction) => Promise<void>
  deleteTransaction: (id: string) => Promise<void>
  // Recurring
  upsertRecurringRule: (rule: Omit<RecurringRule, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<RecurringRule>
  deleteRecurringRule: (id: string) => Promise<void>
  confirmOccurrence: (occId: string, overrideAmountMinor?: number) => Promise<void>
  skipOccurrence: (occId: string) => Promise<void>
  addCalendarException: (ex: Omit<CalendarException, 'id' | 'userId' | 'createdAt'>) => Promise<void>
  deleteCalendarException: (id: string) => Promise<void>
  runCatchUpNow: () => Promise<number>
  // Contacts & Loans
  upsertContact: (contact: Omit<Contact, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<Contact>
  deleteContact: (id: string) => Promise<void>
  createLoan: (input: Omit<Loan, 'id' | 'userId' | 'status' | 'writtenOffMinor' | 'createdAt' | 'updatedAt'>, recordInAccount?: boolean) => Promise<Loan>
  updateLoanStatus: (loanId: string, status: Loan['status'], writtenOffMinor?: number) => Promise<void>
  recordLoanRepayment: (input: {
    loanId: string
    principalMinor: number
    interestMinor?: number
    feeMinor?: number
    accountId?: string | null
    paidAt: string
    notes?: string | null
  }) => Promise<void>
  deleteLoan: (id: string) => Promise<void>
  // Budgets & Goals
  upsertBudget: (budget: Omit<Budget, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<Budget>
  deleteBudget: (id: string) => Promise<void>
  upsertSavingsGoal: (goal: Omit<SavingsGoal, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<SavingsGoal>
  deleteSavingsGoal: (id: string) => Promise<void>
  addGoalAllocation: (goalId: string, amountMinor: number, allocatedAt: string, notes?: string) => Promise<void>
  // Notifications & Backups
  markNotificationRead: (id: string) => Promise<void>
  markAllNotificationsRead: () => Promise<void>
  recordBackupRun: (run: Omit<BackupRun, 'id' | 'userId'>) => Promise<void>
}

const MoneyFlowContext = createContext<MoneyFlowContextValue | null>(null)

export function MoneyFlowProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [authUser, setAuthUser] = useState<AuthUser | null>(null)
  const [health, setHealth] = useState<HealthResponse | null>(null)
  const [dataset, setDataset] = useState<MoneyFlowDataset>(() => createEmptyDataset(LOCAL_USER_ID))
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  )
  const [pendingSyncCount, setPendingSyncCount] = useState(0)
  const [isSyncing, setIsSyncing] = useState(false)
  const [locked, setLocked] = useState(false)
  const [quickEntryOpen, setQuickEntryOpen] = useState(false)

  const userId = authUser?.id ?? LOCAL_USER_ID
  const mode: 'local' | 'cloud' = health?.mode === 'cloud' && authUser ? 'cloud' : 'local'
  const syncTimerRef = useRef<number | null>(null)

  const performSync = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (mode !== 'cloud') return
      if (typeof navigator !== 'undefined' && !navigator.onLine) return
      setIsSyncing(true)
      try {
        const result = await flushSyncQueue(userId)
        setPendingSyncCount(result.remaining)
        if (!opts?.silent && result.applied > 0) {
          toast.success(`Synced ${result.applied} change${result.applied === 1 ? '' : 's'} to Neon`)
        }
        if (result.failed > 0 && !opts?.silent) {
          toast.error(`${result.failed} change(s) failed to sync — saved locally & will retry`)
        }
      } finally {
        setIsSyncing(false)
      }
    },
    [mode, userId],
  )

  const scheduleAutoSync = useCallback(() => {
    if (mode !== 'cloud') return
    if (typeof navigator !== 'undefined' && !navigator.onLine) return
    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current)
    }
    syncTimerRef.current = window.setTimeout(() => {
      syncTimerRef.current = null
      void performSync({ silent: true })
    }, 800)
  }, [mode, performSync])

  useEffect(() => {
    return () => {
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current)
      }
    }
  }, [])

  const queueIfCloud = useCallback(
    async (
      entity: Parameters<typeof enqueueSyncMutation>[0]['entity'],
      action: 'upsert' | 'delete',
      recordId: string,
      payload?: Record<string, unknown>,
    ) => {
      if (mode !== 'cloud') return
      await enqueueSyncMutation({ userId, entity, action, recordId, payload })
      setPendingSyncCount(await getPendingSyncCount(userId))
      scheduleAutoSync()
    },
    [mode, userId, scheduleAutoSync],
  )

  const applyCatchUp = useCallback(
    async (
      current: MoneyFlowDataset,
      syncContext?: { mode: 'local' | 'cloud'; userId: string },
    ): Promise<MoneyFlowDataset> => {
      const todayKey = getDateKeyInTimezone(new Date(), current.preferences.timezone)
      const result = runRecurrenceCatchUp({
        rules: current.recurringRules,
        existingOccurrences: current.recurringOccurrences,
        existingTransactions: current.transactions,
        exceptions: current.calendarExceptions,
        workingDays: current.preferences.workingDays,
        throughDateKey: todayKey,
      })

      if (
        result.newOccurrences.length === 0 &&
        result.newTransactions.length === 0
      ) {
        return current
      }

      await db.transaction(
        'rw',
        [db.recurringOccurrences, db.transactions, db.ledgerEntries],
        async () => {
          if (result.newOccurrences.length) await db.recurringOccurrences.bulkPut(result.newOccurrences)
          if (result.newTransactions.length) await db.transactions.bulkPut(result.newTransactions)
          if (result.newLedgerEntries.length) await db.ledgerEntries.bulkPut(result.newLedgerEntries)
        },
      )

      const activeMode = syncContext?.mode ?? mode
      const activeUserId = syncContext?.userId ?? userId
      if (activeMode === 'cloud') {
        for (const tx of result.newTransactions) {
          await enqueueSyncMutation({
            userId: activeUserId,
            entity: 'transactions',
            action: 'upsert',
            recordId: tx.id,
            payload: tx as unknown as Record<string, unknown>,
          })
        }
        for (const le of result.newLedgerEntries) {
          await enqueueSyncMutation({
            userId: activeUserId,
            entity: 'ledgerEntries',
            action: 'upsert',
            recordId: le.id,
            payload: le as unknown as Record<string, unknown>,
          })
        }
        for (const occ of result.newOccurrences) {
          await enqueueSyncMutation({
            userId: activeUserId,
            entity: 'recurringOccurrences',
            action: 'upsert',
            recordId: occ.id,
            payload: occ as unknown as Record<string, unknown>,
          })
        }
        setPendingSyncCount(await getPendingSyncCount(activeUserId))
        scheduleAutoSync()
      }

      return {
        ...current,
        recurringOccurrences: [...current.recurringOccurrences, ...result.newOccurrences],
        transactions: [...current.transactions, ...result.newTransactions],
        ledgerEntries: [...current.ledgerEntries, ...result.newLedgerEntries],
      }
    },
    [mode, userId, scheduleAutoSync],
  )

  const refreshFromStorage = useCallback(async () => {
    const loaded = await loadUserDataset(userId)
    const caughtUp = await applyCatchUp(loaded)
    setDataset(caughtUp)
    setPendingSyncCount(await getPendingSyncCount(userId))
  }, [userId, applyCatchUp])

  // Initial bootstrap
  useEffect(() => {
    let active = true
    ;(async () => {
      const srvHealth = await checkServerHealth()
      if (!active) return
      setHealth(srvHealth)

      // Surface any Google OAuth callback errors cleanly to the user
      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search)
        const authErr = params.get('auth_error')
        const sheetsOk = params.get('sheets')
        if (authErr) {
          const messages: Record<string, string> = {
            invalid_state: 'Sign-in session expired. Please try again.',
            token_exchange_failed: 'Google token exchange failed. Check Client Secret & Redirect URI.',
            profile_fetch_failed: 'Could not read your Google profile.',
            missing_email: 'Google did not share an email address.',
            oauth_error: 'Sign-in failed. Please verify your OAuth & database setup.',
          }
          toast.error(messages[authErr] ?? `Sign-in failed (${authErr})`)
          params.delete('auth_error')
          const nextSearch = params.toString()
          window.history.replaceState(
            {},
            '',
            `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}`,
          )
        } else if (sheetsOk === 'connected') {
          toast.success('Google Sheets connected! You can now run backups.')
          params.delete('sheets')
          const nextSearch = params.toString()
          window.history.replaceState(
            {},
            '',
            `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}`,
          )
        }
      }

      let signedIn: AuthUser | null = null
      if (srvHealth?.mode === 'cloud') {
        signedIn = await fetchCurrentUser()
      }
      if (!active) return
      setAuthUser(signedIn)
      const uid = signedIn?.id ?? LOCAL_USER_ID

      let loaded = await loadUserDataset(uid)

      // If authenticated cloud mode & online:
      // 1. Flush any unsynced local changes FIRST so reload NEVER loses offline edits!
      // 2. Only overwrite IndexedDB with /api/bootstrap if pending queue is completely empty.
      if (srvHealth?.mode === 'cloud' && signedIn && navigator.onLine) {
        try {
          await flushSyncQueue(uid)
          const remainingAfterFlush = await getPendingSyncCount(uid)
          if (remainingAfterFlush === 0) {
            const bootRes = await fetch('/api/bootstrap', { credentials: 'include' })
            if (bootRes.ok) {
              const boot = (await bootRes.json()) as Partial<MoneyFlowDataset>
              if (boot.accounts && boot.transactions) {
                loaded = {
                  ...createEmptyDataset(uid),
                  ...boot,
                  preferences: boot.preferences ?? loaded.preferences,
                  categories:
                    boot.categories && boot.categories.length > 0
                      ? boot.categories
                      : loaded.categories,
                }
                await replaceUserDataset(uid, loaded)
              }
            }
          }
        } catch {
          // Neon cold-start or network issue: gracefully keep local IndexedDB data
        }
      }

      const caughtUp = await applyCatchUp(loaded, {
        mode: srvHealth?.mode === 'cloud' && signedIn ? 'cloud' : 'local',
        userId: uid,
      })
      if (!active) return
      setDataset(caughtUp)
      setLocked(Boolean(caughtUp.preferences.privacyLockEnabled && caughtUp.preferences.privacyPinHash))
      setPendingSyncCount(await getPendingSyncCount(uid))
      setReady(true)
    })()

    return () => {
      active = false
    }
  }, [applyCatchUp])

  // Theme application
  useEffect(() => {
    const root = document.documentElement
    const apply = () => {
      const modePref = dataset.preferences.theme
      const isDark =
        modePref === 'dark' ||
        (modePref === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
      root.classList.toggle('dark', isDark)
    }
    apply()
    if (dataset.preferences.theme === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)')
      mq.addEventListener('change', apply)
      return () => mq.removeEventListener('change', apply)
    }
  }, [dataset.preferences.theme])

  const syncNow = useCallback(async () => {
    await performSync({ silent: false })
  }, [performSync])

  // Auto-sync on reconnect, tab focus, or initial mount with pending queue
  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true)
      void performSync({ silent: false })
    }
    const onOffline = () => setIsOnline(false)
    const onVisible = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        void performSync({ silent: true })
      }
    }
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [performSync])

  // Retry pending items automatically while online (every 20s only if queue is non-empty)
  useEffect(() => {
    if (mode !== 'cloud' || !isOnline || pendingSyncCount === 0) return
    const timer = window.setInterval(() => {
      void performSync({ silent: true })
    }, 20_000)
    return () => window.clearInterval(timer)
  }, [mode, isOnline, pendingSyncCount, performSync])

  const [nowRef] = useState(() => new Date())
  // Derived values
  const todayKey = useMemo(
    () => getDateKeyInTimezone(nowRef, dataset.preferences.timezone),
    [nowRef, dataset.preferences.timezone],
  )

  const accountBalances = useMemo(
    () => computeAccountBalances(dataset.accounts, dataset.ledgerEntries),
    [dataset.accounts, dataset.ledgerEntries],
  )

  const netWorth = useMemo(
    () =>
      computeNetWorthSummary(
        dataset.accounts,
        accountBalances,
        dataset.loans,
        dataset.loanRepayments,
      ),
    [dataset.accounts, accountBalances, dataset.loans, dataset.loanRepayments],
  )

  const forecast = useMemo(
    () =>
      buildForecast({
        todayKey,
        availableLiquidMinor: netWorth.availableLiquidMinor,
        salaryDayOfMonth: dataset.preferences.salaryDayOfMonth,
        workingDays: dataset.preferences.workingDays,
        rules: dataset.recurringRules,
        occurrences: dataset.recurringOccurrences,
        exceptions: dataset.calendarExceptions,
        loans: dataset.loans,
        loanRepayments: dataset.loanRepayments,
        savingsGoals: dataset.savingsGoals,
        goalAllocations: dataset.goalAllocations,
      }),
    [
      todayKey,
      netWorth.availableLiquidMinor,
      dataset.preferences.salaryDayOfMonth,
      dataset.preferences.workingDays,
      dataset.recurringRules,
      dataset.recurringOccurrences,
      dataset.calendarExceptions,
      dataset.loans,
      dataset.loanRepayments,
      dataset.savingsGoals,
      dataset.goalAllocations,
    ],
  )

  const insights = useMemo(
    () =>
      generateInsights({
        todayKey,
        currency: dataset.preferences.currency,
        locale: dataset.preferences.language,
        hideBalances: dataset.preferences.hideBalances,
        transactions: dataset.transactions,
        categories: dataset.categories,
        budgets: dataset.budgets,
        loans: dataset.loans,
        loanRepayments: dataset.loanRepayments,
        forecast,
      }),
    [
      todayKey,
      dataset.preferences.currency,
      dataset.preferences.language,
      dataset.preferences.hideBalances,
      dataset.transactions,
      dataset.categories,
      dataset.budgets,
      dataset.loans,
      dataset.loanRepayments,
      forecast,
    ],
  )

  const t = useMemo(() => getTranslations(dataset.preferences.language), [dataset.preferences.language])
  const unreadNotificationCount = useMemo(
    () => dataset.notifications.filter((n) => !n.read).length,
    [dataset.notifications],
  )
  const isDemoData = useMemo(
    () =>
      dataset.accounts.some((a) => a.id.startsWith('acc_sample_')) ||
      dataset.transactions.some((tx) => tx.idempotencyKey.startsWith('sample:')),
    [dataset.accounts, dataset.transactions],
  )

  // --- Mutations ---

  const updatePreferences = useCallback(
    async (patch: Partial<UserPreferences>) => {
      const updated: UserPreferences = {
        ...dataset.preferences,
        ...patch,
        userId,
        updatedAt: new Date().toISOString(),
      }
      await db.preferences.put(updated)
      setDataset((d) => ({ ...d, preferences: updated }))
      await queueIfCloud('preferences', 'upsert', userId, updated as unknown as Record<string, unknown>)
    },
    [dataset.preferences, userId, queueIfCloud],
  )

  const signOut = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' })
    } catch {
      // ignore network errors during sign-out
    }
    if (authUser) {
      await clearUserData(authUser.id)
    }
    setAuthUser(null)
    const localData = await loadUserDataset(LOCAL_USER_ID)
    setDataset(localData)
    toast.success('Signed out and cleared local session data')
  }, [authUser])

  const loadSampleData = useCallback(async () => {
    const sample = buildSampleDataset(userId)
    await replaceUserDataset(userId, sample)
    setDataset(sample)
    toast.success('Sample dataset loaded — explore all pages freely!')
  }, [userId])

  const resetAllData = useCallback(async () => {
    await clearUserData(userId)
    const fresh = createEmptyDataset(userId)
    await db.preferences.put(fresh.preferences)
    await db.categories.bulkPut(fresh.categories)
    setDataset(fresh)
    setPendingSyncCount(0)
    toast.success('All data cleared')
  }, [userId])

  const importFullDataset = useCallback(
    async (data: MoneyFlowDataset) => {
      await replaceUserDataset(userId, data)
      const reloaded = await loadUserDataset(userId)
      setDataset(reloaded)
      toast.success('Backup restored successfully')
    },
    [userId],
  )

  const upsertAccount = useCallback(
    async (input: Omit<FinancialAccount, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }) => {
      const now = new Date().toISOString()
      const existing = input.id ? dataset.accounts.find((a) => a.id === input.id) : undefined
      const acc: FinancialAccount = {
        ...input,
        id: input.id ?? generateId('acc'),
        userId,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      }
      await db.accounts.put(acc)
      setDataset((d) => ({
        ...d,
        accounts: existing
          ? d.accounts.map((a) => (a.id === acc.id ? acc : a))
          : [...d.accounts, acc],
      }))
      await queueIfCloud('accounts', 'upsert', acc.id, acc as unknown as Record<string, unknown>)
      return acc
    },
    [dataset.accounts, userId, queueIfCloud],
  )

  const deleteAccount = useCallback(
    async (id: string) => {
      await db.accounts.delete(id)
      setDataset((d) => ({ ...d, accounts: d.accounts.filter((a) => a.id !== id) }))
      await queueIfCloud('accounts', 'delete', id)
    },
    [queueIfCloud],
  )

  const createTransaction = useCallback(
    async (input: NewTransactionInput): Promise<Transaction | null> => {
      const now = new Date().toISOString()
      const idempotencyKey = input.idempotencyKey ?? generateId('idem')

      // Duplicate prevention via idempotency key
      const dup = dataset.transactions.find(
        (t) => !t.deletedAt && t.idempotencyKey === idempotencyKey,
      )
      if (dup) {
        toast.info('Duplicate transaction prevented')
        return null
      }

      const tx: Transaction = {
        id: generateId('tx'),
        userId,
        idempotencyKey,
        type: input.type,
        amountMinor: Math.round(input.amountMinor),
        feeMinor: Math.round(input.feeMinor ?? 0),
        interestMinor: Math.round(input.interestMinor ?? 0),
        accountId: input.accountId,
        toAccountId: input.toAccountId ?? null,
        categoryId: input.categoryId ?? null,
        subcategory: input.subcategory ?? null,
        occurredAt: input.occurredAt ?? `${input.dateKey}T${now.slice(11)}`,
        dateKey: input.dateKey,
        payee: input.payee ?? null,
        notes: input.notes ?? null,
        tags: input.tags ?? [],
        splits: input.splits ?? null,
        recurringRuleId: input.recurringRuleId ?? null,
        loanId: input.loanId ?? null,
        isOfficeExpense: Boolean(input.isOfficeExpense),
        receiptName: input.receiptName ?? null,
        createdAt: now,
        updatedAt: now,
      }

      const entries = buildLedgerEntriesForTransaction(tx)
      if (!assertLedgerBalanced(entries)) {
        toast.error('Ledger entry imbalance prevented')
        return null
      }

      try {
        await db.transaction('rw', [db.transactions, db.ledgerEntries], async () => {
          await db.transactions.put(tx)
          await db.ledgerEntries.bulkPut(entries)
        })
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Database error while saving transaction'
        toast.error(msg)
        return null
      }

      setDataset((d) => ({
        ...d,
        transactions: [tx, ...d.transactions],
        ledgerEntries: [...d.ledgerEntries, ...entries],
      }))

      await queueIfCloud('transactions', 'upsert', tx.id, tx as unknown as Record<string, unknown>)
      for (const e of entries) {
        await queueIfCloud('ledgerEntries', 'upsert', e.id, e as unknown as Record<string, unknown>)
      }
      return tx
    },
    [dataset.transactions, userId, queueIfCloud],
  )

  const reconcileAccount = useCallback(
    async (accountId: string, actualBalanceMinor: number, notes?: string) => {
      const currentBalance = accountBalances.get(accountId) ?? 0
      const delta = Math.round(actualBalanceMinor) - currentBalance
      if (delta === 0) {
        toast.info('Account balance already matches!')
        return
      }
      await createTransaction({
        type: 'adjustment',
        amountMinor: delta,
        accountId,
        dateKey: todayKey,
        payee: 'Balance Reconciliation',
        notes: notes ?? `Reconciled from ${currentBalance / 100} to ${actualBalanceMinor / 100}`,
        tags: ['reconciliation'],
      })
      toast.success('Account reconciled via balanced adjustment entry')
    },
    [accountBalances, createTransaction, todayKey],
  )

  const upsertCategory = useCallback(
    async (input: Omit<Category, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }) => {
      const now = new Date().toISOString()
      const existing = input.id ? dataset.categories.find((c) => c.id === input.id) : undefined
      const cat: Category = {
        ...input,
        id: input.id ?? generateId('cat'),
        userId,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      }
      await db.categories.put(cat)
      setDataset((d) => ({
        ...d,
        categories: existing
          ? d.categories.map((c) => (c.id === cat.id ? cat : c))
          : [...d.categories, cat],
      }))
      await queueIfCloud('categories', 'upsert', cat.id, cat as unknown as Record<string, unknown>)
      return cat
    },
    [dataset.categories, userId, queueIfCloud],
  )

  const deleteCategory = useCallback(
    async (id: string) => {
      await db.categories.delete(id)
      setDataset((d) => ({ ...d, categories: d.categories.filter((c) => c.id !== id) }))
      await queueIfCloud('categories', 'delete', id)
    },
    [queueIfCloud],
  )

  const updateTransaction = useCallback(
    async (tx: Transaction) => {
      const updated = { ...tx, updatedAt: new Date().toISOString() }
      const newEntries = buildLedgerEntriesForTransaction(updated)
      if (!assertLedgerBalanced(newEntries)) {
        toast.error('Ledger imbalance detected')
        return
      }
      try {
        await db.transaction('rw', [db.transactions, db.ledgerEntries], async () => {
          await db.ledgerEntries.where('transactionId').equals(tx.id).delete()
          await db.transactions.put(updated)
          await db.ledgerEntries.bulkPut(newEntries)
        })
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Database error while updating transaction'
        toast.error(msg)
        return
      }
      setDataset((d) => ({
        ...d,
        transactions: d.transactions.map((x) => (x.id === updated.id ? updated : x)),
        ledgerEntries: [
          ...d.ledgerEntries.filter((e) => e.transactionId !== updated.id),
          ...newEntries,
        ],
      }))
      await queueIfCloud('transactions', 'upsert', updated.id, updated as unknown as Record<string, unknown>)
      for (const e of newEntries) {
        await queueIfCloud('ledgerEntries', 'upsert', e.id, e as unknown as Record<string, unknown>)
      }
    },
    [queueIfCloud],
  )

  const deleteTransaction = useCallback(
    async (id: string) => {
      const snapshotTx = dataset.transactions.find((t) => t.id === id)
      const snapshotEntries = dataset.ledgerEntries.filter((e) => e.transactionId === id)
      await db.transaction('rw', [db.transactions, db.ledgerEntries], async () => {
        await db.transactions.delete(id)
        await db.ledgerEntries.where('transactionId').equals(id).delete()
      })
      setDataset((d) => ({
        ...d,
        transactions: d.transactions.filter((x) => x.id !== id),
        ledgerEntries: d.ledgerEntries.filter((e) => e.transactionId !== id),
      }))
      if (mode === 'cloud') {
        const entryIds = snapshotEntries.map((e) => e.id)
        const squashedTx = await squashPendingUpserts(userId, 'transactions', [id])
        await squashPendingUpserts(userId, 'ledgerEntries', entryIds)
        if (!squashedTx) {
          await queueIfCloud('transactions', 'delete', id)
        } else {
          setPendingSyncCount(await getPendingSyncCount(userId))
        }
      }

      if (snapshotTx) {
        toast('Transaction deleted', {
          action: {
            label: 'Undo',
            onClick: async () => {
              await db.transaction('rw', [db.transactions, db.ledgerEntries], async () => {
                await db.transactions.put(snapshotTx)
                await db.ledgerEntries.bulkPut(snapshotEntries)
              })
              setDataset((d) => ({
                ...d,
                transactions: [snapshotTx, ...d.transactions],
                ledgerEntries: [...d.ledgerEntries, ...snapshotEntries],
              }))
            },
          },
        })
      }
    },
    [dataset.transactions, dataset.ledgerEntries, mode, userId, queueIfCloud],
  )

  const upsertRecurringRule = useCallback(
    async (input: Omit<RecurringRule, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }) => {
      const now = new Date().toISOString()
      const existing = input.id ? dataset.recurringRules.find((r) => r.id === input.id) : undefined
      const rule: RecurringRule = {
        ...input,
        id: input.id ?? generateId('rule'),
        userId,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      }
      await db.recurringRules.put(rule)
      await queueIfCloud('recurringRules', 'upsert', rule.id, rule as unknown as Record<string, unknown>)

      const nextRules = existing
        ? dataset.recurringRules.map((r) => (r.id === rule.id ? rule : r))
        : [...dataset.recurringRules, rule]
      const updatedDataset: MoneyFlowDataset = {
        ...dataset,
        recurringRules: nextRules,
      }

      // Immediately run catch-up so auto/pending entries & "My Money" update with NO page refresh!
      const caughtUp = await applyCatchUp(updatedDataset, { mode, userId })
      setDataset(caughtUp)
      return rule
    },
    [dataset, mode, userId, queueIfCloud, applyCatchUp],
  )

  const deleteRecurringRule = useCallback(
    async (id: string) => {
      await db.recurringRules.delete(id)
      await db.recurringOccurrences.where('ruleId').equals(id).delete()
      setDataset((d) => ({
        ...d,
        recurringRules: d.recurringRules.filter((r) => r.id !== id),
        recurringOccurrences: d.recurringOccurrences.filter((o) => o.ruleId !== id),
      }))
      await queueIfCloud('recurringRules', 'delete', id)
    },
    [queueIfCloud],
  )

  const confirmOccurrence = useCallback(
    async (occId: string, overrideAmountMinor?: number) => {
      const occ = dataset.recurringOccurrences.find((o) => o.id === occId)
      if (!occ) return
      const rule = dataset.recurringRules.find((r) => r.id === occ.ruleId)
      if (!rule) return
      const amountMinor = overrideAmountMinor ?? occ.amountMinor
      const tx = await createTransaction({
        type: rule.type,
        amountMinor,
        accountId: rule.accountId,
        toAccountId: rule.toAccountId ?? null,
        categoryId: rule.categoryId ?? null,
        dateKey: occ.occurrenceDate,
        payee: rule.payee ?? rule.title,
        notes: rule.notes ?? `Confirmed recurring: ${rule.title}`,
        tags: ['recurring'],
        recurringRuleId: rule.id,
        isOfficeExpense: rule.kind === 'office_food' || rule.kind === 'office_transport',
        idempotencyKey: `rec:${rule.id}:${occ.occurrenceDate}`,
      })

      const updated: RecurringOccurrence = {
        ...occ,
        amountMinor,
        status: 'confirmed',
        transactionId: tx?.id ?? occ.transactionId,
        updatedAt: new Date().toISOString(),
      }
      await db.recurringOccurrences.put(updated)
      setDataset((d) => ({
        ...d,
        recurringOccurrences: d.recurringOccurrences.map((o) => (o.id === occId ? updated : o)),
      }))
      await queueIfCloud('recurringOccurrences', 'upsert', occId, updated as unknown as Record<string, unknown>)
      toast.success(`${rule.title} recorded`)
    },
    [dataset.recurringOccurrences, dataset.recurringRules, createTransaction, queueIfCloud],
  )

  const skipOccurrence = useCallback(
    async (occId: string) => {
      const occ = dataset.recurringOccurrences.find((o) => o.id === occId)
      if (!occ) return
      const updated: RecurringOccurrence = {
        ...occ,
        status: 'skipped',
        updatedAt: new Date().toISOString(),
      }
      await db.recurringOccurrences.put(updated)
      setDataset((d) => ({
        ...d,
        recurringOccurrences: d.recurringOccurrences.map((o) => (o.id === occId ? updated : o)),
      }))
      await queueIfCloud('recurringOccurrences', 'upsert', occId, updated as unknown as Record<string, unknown>)
      toast.info('Occurrence skipped')
    },
    [dataset.recurringOccurrences, queueIfCloud],
  )

  const addCalendarException = useCallback(
    async (ex: Omit<CalendarException, 'id' | 'userId' | 'createdAt'>) => {
      const item: CalendarException = {
        ...ex,
        id: generateId('exc'),
        userId,
        createdAt: new Date().toISOString(),
      }
      await db.calendarExceptions.put(item)
      setDataset((d) => ({ ...d, calendarExceptions: [...d.calendarExceptions, item] }))
      await queueIfCloud('calendarExceptions', 'upsert', item.id, item as unknown as Record<string, unknown>)
    },
    [userId, queueIfCloud],
  )

  const deleteCalendarException = useCallback(
    async (id: string) => {
      await db.calendarExceptions.delete(id)
      setDataset((d) => ({
        ...d,
        calendarExceptions: d.calendarExceptions.filter((e) => e.id !== id),
      }))
      await queueIfCloud('calendarExceptions', 'delete', id)
    },
    [queueIfCloud],
  )

  const runCatchUpNow = useCallback(async (): Promise<number> => {
    const before = dataset.recurringOccurrences.length
    const updated = await applyCatchUp(dataset)
    setDataset(updated)
    return updated.recurringOccurrences.length - before
  }, [dataset, applyCatchUp])

  const upsertContact = useCallback(
    async (input: Omit<Contact, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }) => {
      const now = new Date().toISOString()
      const existing = input.id ? dataset.contacts.find((c) => c.id === input.id) : undefined
      const contact: Contact = {
        ...input,
        id: input.id ?? generateId('cnt'),
        userId,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      }
      await db.contacts.put(contact)
      setDataset((d) => ({
        ...d,
        contacts: existing
          ? d.contacts.map((c) => (c.id === contact.id ? contact : c))
          : [...d.contacts, contact],
      }))
      await queueIfCloud('contacts', 'upsert', contact.id, contact as unknown as Record<string, unknown>)
      return contact
    },
    [dataset.contacts, userId, queueIfCloud],
  )

  const deleteContact = useCallback(
    async (id: string) => {
      await db.contacts.delete(id)
      setDataset((d) => ({ ...d, contacts: d.contacts.filter((c) => c.id !== id) }))
      await queueIfCloud('contacts', 'delete', id)
    },
    [queueIfCloud],
  )

  const createLoan = useCallback(
    async (
      input: Omit<Loan, 'id' | 'userId' | 'status' | 'writtenOffMinor' | 'createdAt' | 'updatedAt'>,
      recordInAccount = true,
    ) => {
      const now = new Date().toISOString()
      const loan: Loan = {
        ...input,
        id: generateId('loan'),
        userId,
        status: 'active',
        writtenOffMinor: 0,
        createdAt: now,
        updatedAt: now,
      }
      await db.loans.put(loan)
      setDataset((d) => ({ ...d, loans: [loan, ...d.loans] }))
      await queueIfCloud('loans', 'upsert', loan.id, loan as unknown as Record<string, unknown>)

      if (recordInAccount && loan.accountId) {
        const contact = dataset.contacts.find((c) => c.id === loan.contactId)
        await createTransaction({
          type: loan.direction === 'lent' ? 'loan_given' : 'loan_received',
          amountMinor: loan.principalMinor,
          accountId: loan.accountId,
          dateKey: loan.startDate,
          payee: contact?.name ?? loan.title,
          notes: `Loan ${loan.direction}: ${loan.title}`,
          loanId: loan.id,
          tags: ['loan'],
        })
      }
      return loan
    },
    [dataset.contacts, userId, createTransaction, queueIfCloud],
  )

  const updateLoanStatus = useCallback(
    async (loanId: string, status: Loan['status'], writtenOffMinor?: number) => {
      const loan = dataset.loans.find((l) => l.id === loanId)
      if (!loan) return
      const updated: Loan = {
        ...loan,
        status,
        writtenOffMinor: writtenOffMinor ?? loan.writtenOffMinor,
        updatedAt: new Date().toISOString(),
      }
      await db.loans.put(updated)
      setDataset((d) => ({ ...d, loans: d.loans.map((l) => (l.id === loanId ? updated : l)) }))
      await queueIfCloud('loans', 'upsert', loanId, updated as unknown as Record<string, unknown>)
    },
    [dataset.loans, queueIfCloud],
  )

  const recordLoanRepayment = useCallback(
    async (input: {
      loanId: string
      principalMinor: number
      interestMinor?: number
      feeMinor?: number
      accountId?: string | null
      paidAt: string
      notes?: string | null
    }) => {
      const loan = dataset.loans.find((l) => l.id === input.loanId)
      if (!loan) return
      const now = new Date().toISOString()

      let txId: string | null = null
      if (input.accountId) {
        const contact = dataset.contacts.find((c) => c.id === loan.contactId)
        const tx = await createTransaction({
          type: loan.direction === 'lent' ? 'loan_repayment_received' : 'loan_repayment_paid',
          amountMinor: input.principalMinor,
          interestMinor: input.interestMinor ?? 0,
          feeMinor: input.feeMinor ?? 0,
          accountId: input.accountId,
          dateKey: input.paidAt,
          payee: contact?.name ?? loan.title,
          notes: input.notes ?? `Repayment for ${loan.title}`,
          loanId: loan.id,
          tags: ['loan', 'repayment'],
        })
        txId = tx?.id ?? null
      }

      const repayment: LoanRepayment = {
        id: generateId('rep'),
        userId,
        loanId: loan.id,
        principalMinor: Math.round(input.principalMinor),
        interestMinor: Math.round(input.interestMinor ?? 0),
        feeMinor: Math.round(input.feeMinor ?? 0),
        accountId: input.accountId ?? null,
        transactionId: txId,
        paidAt: input.paidAt,
        notes: input.notes ?? null,
        createdAt: now,
      }
      await db.loanRepayments.put(repayment)

      const allRepayments = [...dataset.loanRepayments, repayment]
      const totalRepaid = allRepayments
        .filter((r) => r.loanId === loan.id)
        .reduce((s, r) => s + r.principalMinor, 0)
      const outstanding = Math.max(0, loan.principalMinor - totalRepaid - loan.writtenOffMinor)
      const newStatus: Loan['status'] = outstanding === 0 ? 'settled' : 'partially_paid'
      const updatedLoan: Loan = { ...loan, status: newStatus, updatedAt: now }
      await db.loans.put(updatedLoan)

      setDataset((d) => ({
        ...d,
        loanRepayments: [...d.loanRepayments, repayment],
        loans: d.loans.map((l) => (l.id === loan.id ? updatedLoan : l)),
      }))
      await queueIfCloud('loanRepayments', 'upsert', repayment.id, repayment as unknown as Record<string, unknown>)
      await queueIfCloud('loans', 'upsert', loan.id, updatedLoan as unknown as Record<string, unknown>)
    },
    [dataset.loans, dataset.loanRepayments, dataset.contacts, userId, createTransaction, queueIfCloud],
  )

  const deleteLoan = useCallback(
    async (id: string) => {
      await db.loans.delete(id)
      await db.loanRepayments.where('loanId').equals(id).delete()
      setDataset((d) => ({
        ...d,
        loans: d.loans.filter((l) => l.id !== id),
        loanRepayments: d.loanRepayments.filter((r) => r.loanId !== id),
      }))
      await queueIfCloud('loans', 'delete', id)
    },
    [queueIfCloud],
  )

  const upsertBudget = useCallback(
    async (input: Omit<Budget, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }) => {
      const now = new Date().toISOString()
      const existing = input.id ? dataset.budgets.find((b) => b.id === input.id) : undefined
      const budget: Budget = {
        ...input,
        id: input.id ?? generateId('bgt'),
        userId,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      }
      await db.budgets.put(budget)
      setDataset((d) => ({
        ...d,
        budgets: existing
          ? d.budgets.map((b) => (b.id === budget.id ? budget : b))
          : [...d.budgets, budget],
      }))
      await queueIfCloud('budgets', 'upsert', budget.id, budget as unknown as Record<string, unknown>)
      return budget
    },
    [dataset.budgets, userId, queueIfCloud],
  )

  const deleteBudget = useCallback(
    async (id: string) => {
      await db.budgets.delete(id)
      setDataset((d) => ({ ...d, budgets: d.budgets.filter((b) => b.id !== id) }))
      await queueIfCloud('budgets', 'delete', id)
    },
    [queueIfCloud],
  )

  const upsertSavingsGoal = useCallback(
    async (input: Omit<SavingsGoal, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }) => {
      const now = new Date().toISOString()
      const existing = input.id ? dataset.savingsGoals.find((g) => g.id === input.id) : undefined
      const goal: SavingsGoal = {
        ...input,
        id: input.id ?? generateId('goal'),
        userId,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      }
      await db.savingsGoals.put(goal)
      setDataset((d) => ({
        ...d,
        savingsGoals: existing
          ? d.savingsGoals.map((g) => (g.id === goal.id ? goal : g))
          : [...d.savingsGoals, goal],
      }))
      await queueIfCloud('savingsGoals', 'upsert', goal.id, goal as unknown as Record<string, unknown>)
      return goal
    },
    [dataset.savingsGoals, userId, queueIfCloud],
  )

  const deleteSavingsGoal = useCallback(
    async (id: string) => {
      await db.savingsGoals.delete(id)
      await db.goalAllocations.where('goalId').equals(id).delete()
      setDataset((d) => ({
        ...d,
        savingsGoals: d.savingsGoals.filter((g) => g.id !== id),
        goalAllocations: d.goalAllocations.filter((a) => a.goalId !== id),
      }))
      await queueIfCloud('savingsGoals', 'delete', id)
    },
    [queueIfCloud],
  )

  const addGoalAllocation = useCallback(
    async (goalId: string, amountMinor: number, allocatedAt: string, notes?: string) => {
      const allocation: GoalAllocation = {
        id: generateId('ga'),
        userId,
        goalId,
        amountMinor: Math.round(amountMinor),
        allocatedAt,
        notes: notes ?? null,
        createdAt: new Date().toISOString(),
      }
      await db.goalAllocations.put(allocation)
      setDataset((d) => ({ ...d, goalAllocations: [...d.goalAllocations, allocation] }))
      await queueIfCloud('goalAllocations', 'upsert', allocation.id, allocation as unknown as Record<string, unknown>)
      toast.success('Savings allocation updated (not double-counted as expense)')
    },
    [userId, queueIfCloud],
  )

  const markNotificationRead = useCallback(
    async (id: string) => {
      const existing = dataset.notifications.find((n) => n.id === id)
      if (!existing) return
      const updated: AppNotification = { ...existing, read: true }
      await db.notifications.put(updated)
      setDataset((d) => ({
        ...d,
        notifications: d.notifications.map((n) => (n.id === id ? updated : n)),
      }))
    },
    [dataset.notifications],
  )

  const markAllNotificationsRead = useCallback(async () => {
    const updated = dataset.notifications.map((n) => ({ ...n, read: true }))
    await db.notifications.bulkPut(updated)
    setDataset((d) => ({ ...d, notifications: updated }))
  }, [dataset.notifications])

  const recordBackupRun = useCallback(
    async (run: Omit<BackupRun, 'id' | 'userId'>) => {
      const item: BackupRun = { ...run, id: generateId('bk'), userId }
      await db.backupRuns.put(item)
      setDataset((d) => ({ ...d, backupRuns: [item, ...d.backupRuns] }))
    },
    [userId],
  )

  const value: MoneyFlowContextValue = {
    ready,
    userId,
    authUser,
    health,
    mode,
    isOnline,
    pendingSyncCount,
    isSyncing,
    locked,
    unlockApp: () => setLocked(false),
    lockApp: () => {
      if (dataset.preferences.privacyPinHash) setLocked(true)
    },
    dataset,
    t,
    todayKey,
    accountBalances,
    netWorth,
    forecast,
    insights,
    unreadNotificationCount,
    isDemoData,
    quickEntryOpen,
    setQuickEntryOpen,
    refreshFromStorage,
    syncNow,
    signOut,
    updatePreferences,
    loadSampleData,
    resetAllData,
    importFullDataset,
    upsertAccount,
    deleteAccount,
    reconcileAccount,
    upsertCategory,
    deleteCategory,
    createTransaction,
    updateTransaction,
    deleteTransaction,
    upsertRecurringRule,
    deleteRecurringRule,
    confirmOccurrence,
    skipOccurrence,
    addCalendarException,
    deleteCalendarException,
    runCatchUpNow,
    upsertContact,
    deleteContact,
    createLoan,
    updateLoanStatus,
    recordLoanRepayment,
    deleteLoan,
    upsertBudget,
    deleteBudget,
    upsertSavingsGoal,
    deleteSavingsGoal,
    addGoalAllocation,
    markNotificationRead,
    markAllNotificationsRead,
    recordBackupRun,
  }

  return <MoneyFlowContext.Provider value={value}>{children}</MoneyFlowContext.Provider>
}

export function useMoneyFlow() {
  const ctx = useContext(MoneyFlowContext)
  if (!ctx) throw new Error('useMoneyFlow must be used within MoneyFlowProvider')
  return ctx
}
