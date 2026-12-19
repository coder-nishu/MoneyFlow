import {
  SYSTEM_ACCOUNTS,
  type FinancialAccount,
  type LedgerEntry,
  type Loan,
  type LoanRepayment,
  type Transaction,
} from '../types/domain'
import { generateId } from './utils'

/**
 * Generates strictly balanced double-entry ledger legs for any transaction.
 *
 * Asset accounts: balance = openingBalance + SUM(debit) - SUM(credit)
 * Credit card liability accounts: net balance = openingBalance + SUM(debit) - SUM(credit)
 *   (negative means money owed to the card issuer).
 */
export function buildLedgerEntriesForTransaction(tx: Transaction): LedgerEntry[] {
  const entries: LedgerEntry[] = []
  const now = new Date().toISOString()

  const push = (
    accountRef: string,
    direction: 'debit' | 'credit',
    amountMinor: number,
    isUserAccount: boolean,
  ) => {
    if (amountMinor <= 0) return
    entries.push({
      id: generateId('le'),
      userId: tx.userId,
      transactionId: tx.id,
      accountRef,
      accountId: isUserAccount ? accountRef : null,
      direction,
      amountMinor: Math.round(amountMinor),
      dateKey: tx.dateKey,
      createdAt: now,
    })
  }

  const amount = Math.round(tx.amountMinor)
  const fee = Math.round(tx.feeMinor || 0)
  const interest = Math.round(tx.interestMinor || 0)

  switch (tx.type) {
    case 'income':
      push(tx.accountId, 'debit', amount, true)
      push(SYSTEM_ACCOUNTS.INCOME, 'credit', amount, false)
      break

    case 'expense':
      push(SYSTEM_ACCOUNTS.EXPENSE, 'debit', amount + fee, false)
      push(tx.accountId, 'credit', amount + fee, true)
      break

    case 'transfer':
      if (!tx.toAccountId) {
        throw new Error('Transfer transaction requires a destination account')
      }
      push(tx.toAccountId, 'debit', amount, true)
      if (fee > 0) {
        push(SYSTEM_ACCOUNTS.EXPENSE, 'debit', fee, false)
      }
      push(tx.accountId, 'credit', amount + fee, true)
      break

    case 'loan_given':
      // Principal is a receivable asset, NOT an expense.
      push(SYSTEM_ACCOUNTS.LOAN_RECEIVABLE, 'debit', amount, false)
      if (fee > 0) {
        push(SYSTEM_ACCOUNTS.EXPENSE, 'debit', fee, false)
      }
      push(tx.accountId, 'credit', amount + fee, true)
      break

    case 'loan_received':
      // Principal creates a liability, NOT income.
      push(tx.accountId, 'debit', amount, true)
      if (fee > 0) {
        push(SYSTEM_ACCOUNTS.EXPENSE, 'debit', fee, false)
      }
      push(SYSTEM_ACCOUNTS.LOAN_PAYABLE, 'credit', amount + fee, false)
      break

    case 'loan_repayment_paid':
      // Repaying debt reduces liability (principal); interest & fees are expenses.
      push(SYSTEM_ACCOUNTS.LOAN_PAYABLE, 'debit', amount, false)
      if (interest > 0) {
        push(SYSTEM_ACCOUNTS.INTEREST_EXPENSE, 'debit', interest, false)
      }
      if (fee > 0) {
        push(SYSTEM_ACCOUNTS.EXPENSE, 'debit', fee, false)
      }
      push(tx.accountId, 'credit', amount + interest + fee, true)
      break

    case 'loan_repayment_received':
      // Collecting debt reduces receivable (principal); interest is income.
      push(tx.accountId, 'debit', amount + interest, true)
      push(SYSTEM_ACCOUNTS.LOAN_RECEIVABLE, 'credit', amount, false)
      if (interest > 0) {
        push(SYSTEM_ACCOUNTS.INTEREST_INCOME, 'credit', interest, false)
      }
      break

    case 'refund':
      push(tx.accountId, 'debit', amount, true)
      push(SYSTEM_ACCOUNTS.EXPENSE, 'credit', amount, false)
      break

    case 'adjustment':
      // amount > 0 increases account balance; negative decreases it (handled via signed check)
      if (amount >= 0) {
        push(tx.accountId, 'debit', amount, true)
        push(SYSTEM_ACCOUNTS.EQUITY, 'credit', amount, false)
      } else {
        push(SYSTEM_ACCOUNTS.EQUITY, 'debit', Math.abs(amount), false)
        push(tx.accountId, 'credit', Math.abs(amount), true)
      }
      break
  }

  return entries
}

export function assertLedgerBalanced(entries: LedgerEntry[]): boolean {
  let debits = 0
  let credits = 0
  for (const e of entries) {
    if (e.amountMinor <= 0) return false
    if (e.direction === 'debit') debits += e.amountMinor
    else credits += e.amountMinor
  }
  return debits === credits
}

/**
 * Computes account balances directly from opening balances + balanced ledger entries.
 */
export function computeAccountBalances(
  accounts: FinancialAccount[],
  ledgerEntries: LedgerEntry[],
): Map<string, number> {
  const balances = new Map<string, number>()
  for (const acc of accounts) {
    balances.set(acc.id, Math.round(acc.openingBalanceMinor))
  }
  for (const entry of ledgerEntries) {
    if (!entry.accountId) continue
    const current = balances.get(entry.accountId) ?? 0
    const delta = entry.direction === 'debit' ? entry.amountMinor : -entry.amountMinor
    balances.set(entry.accountId, current + delta)
  }
  return balances
}

/**
 * Computes income & expense totals for a set of transactions.
 * Strictly follows financial classification rules:
 * - Transfers do NOT count as income or expense (only transfer fees count as expense).
 * - Loan principal does NOT count as income or expense (only interest & fees count).
 * - Refunds reduce total expenses.
 * - Adjustments do NOT count as income or expense.
 */
export function computeCashFlowSummary(transactions: Transaction[]): {
  incomeMinor: number
  expenseMinor: number
  netMinor: number
  savingsRatePct: number
  transferVolumeMinor: number
} {
  let incomeMinor = 0
  let expenseMinor = 0
  let transferVolumeMinor = 0

  for (const tx of transactions) {
    if (tx.deletedAt) continue
    switch (tx.type) {
      case 'income':
        incomeMinor += tx.amountMinor
        break
      case 'expense':
        expenseMinor += tx.amountMinor + (tx.feeMinor || 0)
        break
      case 'refund':
        expenseMinor = Math.max(0, expenseMinor - tx.amountMinor)
        break
      case 'transfer':
        transferVolumeMinor += tx.amountMinor
        expenseMinor += tx.feeMinor || 0
        break
      case 'loan_repayment_paid':
        expenseMinor += (tx.interestMinor || 0) + (tx.feeMinor || 0)
        break
      case 'loan_repayment_received':
        incomeMinor += tx.interestMinor || 0
        break
      case 'loan_given':
      case 'loan_received':
        expenseMinor += tx.feeMinor || 0
        break
      case 'adjustment':
        break
    }
  }

  const netMinor = incomeMinor - expenseMinor
  const savingsRatePct =
    incomeMinor > 0 ? Math.round(((incomeMinor - expenseMinor) / incomeMinor) * 100) : 0

  return { incomeMinor, expenseMinor, netMinor, savingsRatePct, transferVolumeMinor }
}

/**
 * Computes loan outstanding balances from principal minus repayments minus write-offs.
 */
export function computeLoanBalance(
  loan: Loan,
  repayments: LoanRepayment[],
): {
  repaidPrincipalMinor: number
  repaidInterestMinor: number
  repaidFeeMinor: number
  outstandingMinor: number
  progressPct: number
} {
  let repaidPrincipalMinor = 0
  let repaidInterestMinor = 0
  let repaidFeeMinor = 0

  for (const r of repayments) {
    if (r.loanId !== loan.id) continue
    repaidPrincipalMinor += r.principalMinor
    repaidInterestMinor += r.interestMinor || 0
    repaidFeeMinor += r.feeMinor || 0
  }

  if (loan.status === 'cancelled') {
    return {
      repaidPrincipalMinor,
      repaidInterestMinor,
      repaidFeeMinor,
      outstandingMinor: 0,
      progressPct: 100,
    }
  }

  const outstandingMinor = Math.max(
    0,
    loan.principalMinor - repaidPrincipalMinor - (loan.writtenOffMinor || 0),
  )
  const settled = loan.principalMinor - outstandingMinor
  const progressPct =
    loan.principalMinor > 0 ? Math.min(100, Math.round((settled / loan.principalMinor) * 100)) : 100

  return {
    repaidPrincipalMinor,
    repaidInterestMinor,
    repaidFeeMinor,
    outstandingMinor,
    progressPct,
  }
}

export function computeNetWorthSummary(
  accounts: FinancialAccount[],
  balances: Map<string, number>,
  loans: Loan[],
  repayments: LoanRepayment[],
): {
  availableLiquidMinor: number
  creditCardDebtMinor: number
  totalAssetsMinor: number
  totalLiabilitiesMinor: number
  lentOutstandingMinor: number
  borrowedOutstandingMinor: number
  netWorthMinor: number
} {
  let availableLiquidMinor = 0
  let creditCardDebtMinor = 0
  let totalAssetsMinor = 0

  for (const acc of accounts) {
    if (acc.archived) continue
    const bal = balances.get(acc.id) ?? 0
    if (acc.type === 'credit_card') {
      if (bal < 0) creditCardDebtMinor += Math.abs(bal)
      else availableLiquidMinor += bal
    } else {
      availableLiquidMinor += bal
      if (acc.includeInNetWorth && bal > 0) {
        totalAssetsMinor += bal
      } else if (acc.includeInNetWorth && bal < 0) {
        creditCardDebtMinor += Math.abs(bal)
      }
    }
  }

  let lentOutstandingMinor = 0
  let borrowedOutstandingMinor = 0
  for (const loan of loans) {
    const info = computeLoanBalance(loan, repayments)
    if (loan.direction === 'lent') lentOutstandingMinor += info.outstandingMinor
    else borrowedOutstandingMinor += info.outstandingMinor
  }

  const totalLiabilitiesMinor = creditCardDebtMinor + borrowedOutstandingMinor
  const netWorthMinor = totalAssetsMinor + lentOutstandingMinor - totalLiabilitiesMinor

  return {
    availableLiquidMinor,
    creditCardDebtMinor,
    totalAssetsMinor,
    totalLiabilitiesMinor,
    lentOutstandingMinor,
    borrowedOutstandingMinor,
    netWorthMinor,
  }
}

/**
 * Expense breakdown per category (respects split transactions and refunds).
 */
export function computeCategorySpending(
  transactions: Transaction[],
): Map<string, number> {
  const map = new Map<string, number>()
  for (const tx of transactions) {
    if (tx.deletedAt) continue
    if (tx.type === 'expense') {
      if (tx.splits && tx.splits.length > 0) {
        for (const s of tx.splits) {
          map.set(s.categoryId, (map.get(s.categoryId) ?? 0) + s.amountMinor)
        }
      } else {
        const key = tx.categoryId ?? 'cat_other_expense'
        map.set(key, (map.get(key) ?? 0) + tx.amountMinor + (tx.feeMinor || 0))
      }
    } else if (tx.type === 'refund') {
      const key = tx.categoryId ?? 'cat_other_expense'
      map.set(key, Math.max(0, (map.get(key) ?? 0) - tx.amountMinor))
    } else if (tx.type === 'transfer' && tx.feeMinor > 0) {
      map.set('cat_fees', (map.get('cat_fees') ?? 0) + tx.feeMinor)
    }
  }
  return map
}
