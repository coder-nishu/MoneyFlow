import { describe, expect, it } from 'vitest'
import {
  assertLedgerBalanced,
  buildLedgerEntriesForTransaction,
  computeAccountBalances,
  computeCashFlowSummary,
  computeCategorySpending,
  computeLoanBalance,
  computeNetWorthSummary,
} from '../lib/ledger'
import type { FinancialAccount, Loan, LoanRepayment, Transaction } from '../types/domain'

const now = '2026-12-01T09:00:00.000Z'

const accounts: FinancialAccount[] = [
  { id: 'bank', userId: 'u1', name: 'Bank', type: 'bank', currency: 'BDT', openingBalanceMinor: 1_000_000, color: '#0284c7', includeInNetWorth: true, archived: false, createdAt: now, updatedAt: now },
  { id: 'cash', userId: 'u1', name: 'Cash', type: 'cash', currency: 'BDT', openingBalanceMinor: 200_000, color: '#16a34a', includeInNetWorth: true, archived: false, createdAt: now, updatedAt: now },
  { id: 'card', userId: 'u1', name: 'Card', type: 'credit_card', currency: 'BDT', openingBalanceMinor: -100_000, color: '#be123c', includeInNetWorth: true, archived: false, createdAt: now, updatedAt: now },
]

function makeTx(partial: Partial<Transaction> & Pick<Transaction, 'id' | 'type' | 'amountMinor' | 'accountId'>): Transaction {
  return {
    userId: 'u1',
    idempotencyKey: partial.id,
    feeMinor: 0,
    interestMinor: 0,
    dateKey: '2026-12-10',
    occurredAt: now,
    tags: [],
    isOfficeExpense: false,
    createdAt: now,
    updatedAt: now,
    ...partial,
  }
}

describe('double-entry ledger & financial classification', () => {
  it('generates balanced debit/credit entries for every transaction type', () => {
    const txs: Transaction[] = [
      makeTx({ id: 't1', type: 'income', amountMinor: 3_500_000, accountId: 'bank' }),
      makeTx({ id: 't2', type: 'expense', amountMinor: 15_000, accountId: 'cash', feeMinor: 500 }),
      makeTx({ id: 't3', type: 'transfer', amountMinor: 500_000, accountId: 'bank', toAccountId: 'cash', feeMinor: 1_850 }),
      makeTx({ id: 't4', type: 'loan_given', amountMinor: 200_000, accountId: 'bank' }),
      makeTx({ id: 't5', type: 'loan_received', amountMinor: 100_000, accountId: 'cash' }),
      makeTx({ id: 't6', type: 'loan_repayment_paid', amountMinor: 50_000, interestMinor: 5_000, feeMinor: 500, accountId: 'cash' }),
      makeTx({ id: 't7', type: 'loan_repayment_received', amountMinor: 80_000, interestMinor: 2_000, accountId: 'bank' }),
      makeTx({ id: 't8', type: 'refund', amountMinor: 5_000, accountId: 'cash' }),
      makeTx({ id: 't9', type: 'adjustment', amountMinor: -1_000, accountId: 'cash' }),
    ]

    for (const tx of txs) {
      const entries = buildLedgerEntriesForTransaction(tx)
      expect(entries.length).toBeGreaterThanOrEqual(2)
      expect(assertLedgerBalanced(entries)).toBe(true)
    }
  })

  it('derives account balances strictly from opening balance + ledger entries', () => {
    const txs = [
      makeTx({ id: 't1', type: 'income', amountMinor: 500_000, accountId: 'bank' }),
      makeTx({ id: 't2', type: 'transfer', amountMinor: 200_000, feeMinor: 1_000, accountId: 'bank', toAccountId: 'cash' }),
      makeTx({ id: 't3', type: 'expense', amountMinor: 50_000, accountId: 'cash' }),
    ]
    const entries = txs.flatMap(buildLedgerEntriesForTransaction)
    const balances = computeAccountBalances(accounts, entries)
    expect(balances.get('bank')).toBe(1_000_000 + 500_000 - 201_000)
    expect(balances.get('cash')).toBe(200_000 + 200_000 - 50_000)
    expect(balances.get('card')).toBe(-100_000)
  })

  it('excludes internal transfers and loan principal from income/expense totals', () => {
    const txs = [
      makeTx({ id: 't1', type: 'income', amountMinor: 3_500_000, accountId: 'bank' }),
      makeTx({ id: 't2', type: 'transfer', amountMinor: 1_000_000, feeMinor: 1_500, accountId: 'bank', toAccountId: 'cash' }),
      makeTx({ id: 't3', type: 'loan_given', amountMinor: 500_000, accountId: 'bank' }),
      makeTx({ id: 't4', type: 'loan_received', amountMinor: 300_000, accountId: 'cash' }),
      makeTx({ id: 't5', type: 'loan_repayment_paid', amountMinor: 100_000, interestMinor: 5_000, accountId: 'cash' }),
      makeTx({ id: 't6', type: 'loan_repayment_received', amountMinor: 200_000, interestMinor: 4_000, accountId: 'bank' }),
      makeTx({ id: 't7', type: 'expense', amountMinor: 20_000, accountId: 'cash' }),
      makeTx({ id: 't8', type: 'refund', amountMinor: 5_000, accountId: 'cash' }),
    ]
    const summary = computeCashFlowSummary(txs)
    // Income = 3,500,000 + 4,000 loan interest income
    expect(summary.incomeMinor).toBe(3_504_000)
    // Expense = 20,000 - 5,000 refund + 1,500 transfer fee + 5,000 loan interest expense
    expect(summary.expenseMinor).toBe(21_500)
    expect(summary.transferVolumeMinor).toBe(1_000_000)
  })

  it('computes partial loan repayments, write-offs, and net worth accurately', () => {
    const loan: Loan = {
      id: 'l1',
      userId: 'u1',
      contactId: 'c1',
      direction: 'lent',
      title: 'Friend loan',
      principalMinor: 500_000,
      interestRatePct: 0,
      startDate: '2026-11-01',
      status: 'partially_paid',
      writtenOffMinor: 50_000,
      createdAt: now,
      updatedAt: now,
    }
    const repayments: LoanRepayment[] = [
      { id: 'r1', userId: 'u1', loanId: 'l1', principalMinor: 150_000, interestMinor: 0, feeMinor: 0, paidAt: '2026-11-15', createdAt: now },
    ]
    const bal = computeLoanBalance(loan, repayments)
    expect(bal.outstandingMinor).toBe(300_000)

    const balances = computeAccountBalances(accounts, [])
    const nw = computeNetWorthSummary(accounts, balances, [loan], repayments)
    // Assets: 1,000,000 + 200,000 = 1,200,000 | Lent: 300,000 | Card liability: 100,000
    expect(nw.netWorthMinor).toBe(1_400_000)
  })

  it('respects split transactions in category spending breakdown', () => {
    const tx = makeTx({
      id: 'split1',
      type: 'expense',
      amountMinor: 100_000,
      accountId: 'cash',
      splits: [
        { categoryId: 'cat_food', amountMinor: 60_000 },
        { categoryId: 'cat_groceries', amountMinor: 40_000 },
      ],
    })
    const map = computeCategorySpending([tx])
    expect(map.get('cat_food')).toBe(60_000)
    expect(map.get('cat_groceries')).toBe(40_000)
  })
})
