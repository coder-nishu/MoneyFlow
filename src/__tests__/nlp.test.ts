import { describe, expect, it } from 'vitest'
import { createDefaultCategories } from '../lib/defaults'
import { parseNaturalEntry } from '../lib/nlp'
import type { FinancialAccount } from '../types/domain'

const now = '2026-12-01T00:00:00.000Z'
const accounts: FinancialAccount[] = [
  { id: 'cash', userId: 'u1', name: 'Cash Wallet', type: 'cash', currency: 'BDT', openingBalanceMinor: 0, color: '#16a34a', includeInNetWorth: true, archived: false, createdAt: now, updatedAt: now },
  { id: 'bkash', userId: 'u1', name: 'bKash', type: 'bkash', currency: 'BDT', openingBalanceMinor: 0, color: '#e11d48', includeInNetWorth: true, archived: false, createdAt: now, updatedAt: now },
  { id: 'bank', userId: 'u1', name: 'BRAC Bank', type: 'bank', currency: 'BDT', openingBalanceMinor: 0, color: '#0284c7', includeInNetWorth: true, archived: false, createdAt: now, updatedAt: now },
]
const categories = createDefaultCategories('u1')

describe('natural language quick entry parser', () => {
  it('parses "Lunch 150 cash"', () => {
    const res = parseNaturalEntry('Lunch 150 cash', accounts, categories)
    expect(res.type).toBe('expense')
    expect(res.amountMinor).toBe(15000)
    expect(res.accountId).toBe('cash')
    expect(res.categoryId).toBe('cat_food')
    expect(res.confidence).toBe('high')
  })

  it('parses "Rickshaw 60 bKash"', () => {
    const res = parseNaturalEntry('Rickshaw 60 bKash', accounts, categories)
    expect(res.type).toBe('expense')
    expect(res.amountMinor).toBe(6000)
    expect(res.accountId).toBe('bkash')
    expect(res.categoryId).toBe('cat_transport')
  })

  it('parses "Salary 35000 bank"', () => {
    const res = parseNaturalEntry('Salary 35000 bank', accounts, categories)
    expect(res.type).toBe('income')
    expect(res.amountMinor).toBe(3500000)
    expect(res.accountId).toBe('bank')
    expect(res.categoryId).toBe('cat_salary')
  })

  it('does not falsely match "QA Test 1" as Healthcare', () => {
    const res = parseNaturalEntry('QA Test 1', accounts, categories)
    expect(res.categoryId).toBe('cat_other_expense')
  })

  it('parses Bengali numerals and keywords', () => {
    const res = parseNaturalEntry('রিকশা ৬০ বিকাশ', accounts, categories)
    expect(res.amountMinor).toBe(6000)
    expect(res.accountId).toBe('bkash')
    expect(res.categoryId).toBe('cat_transport')
  })
})
