import type {
  Category,
  FinancialAccount,
  MoneyFlowDataset,
  UserPreferences,
} from '../types/domain'
import { generateId, getDateKeyInTimezone } from './utils'

export const LOCAL_USER_ID = 'local-user'

export function createDefaultPreferences(userId = LOCAL_USER_ID): UserPreferences {
  return {
    userId,
    currency: 'BDT',
    language: 'en',
    timezone: 'Asia/Dhaka',
    dateFormat: 'dd MMM yyyy',
    theme: 'system',
    workingDays: [1, 2, 3, 4, 5],
    salaryDayOfMonth: 1,
    salaryAmountMinor: 0,
    dailyTransportMinor: 0,
    dailyFoodMinor: 0,
    onboardingCompleted: false,
    hideBalances: false,
    privacyLockEnabled: false,
    privacyPinHash: null,
    browserNotifications: false,
    sheetsSpreadsheetId: null,
    sheetsBackupEnabled: false,
    updatedAt: new Date().toISOString(),
  }
}

export function createDefaultCategories(userId = LOCAL_USER_ID): Category[] {
  const now = new Date().toISOString()
  const items: Array<{
    id: string
    name: string
    nameBn: string
    kind: 'income' | 'expense' | 'both'
    icon: string
    color: string
    essential: boolean
  }> = [
    // Expense categories
    { id: 'cat_food', name: 'Food & Dining', nameBn: 'খাবার ও ডাইনিং', kind: 'expense', icon: 'utensils', color: '#f97316', essential: true },
    { id: 'cat_office_food', name: 'Office Food', nameBn: 'অফিস খাবার', kind: 'expense', icon: 'coffee', color: '#ea580c', essential: true },
    { id: 'cat_transport', name: 'Transportation', nameBn: 'যাতায়াত', kind: 'expense', icon: 'bus', color: '#0284c7', essential: true },
    { id: 'cat_office_transport', name: 'Office Commute', nameBn: 'অফিস যাতায়াত', kind: 'expense', icon: 'train', color: '#0369a1', essential: true },
    { id: 'cat_groceries', name: 'Groceries', nameBn: 'বাজার', kind: 'expense', icon: 'shopping-basket', color: '#16a34a', essential: true },
    { id: 'cat_rent', name: 'Rent & Housing', nameBn: 'বাসা ভাড়া', kind: 'expense', icon: 'home', color: '#7c3aed', essential: true },
    { id: 'cat_utilities', name: 'Bills & Utilities', nameBn: 'বিল ও ইউটিলিটি', kind: 'expense', icon: 'zap', color: '#eab308', essential: true },
    { id: 'cat_internet', name: 'Internet & Mobile', nameBn: 'ইন্টারনেট ও মোবাইল', kind: 'expense', icon: 'wifi', color: '#2563eb', essential: true },
    { id: 'cat_health', name: 'Healthcare', nameBn: 'স্বাস্থ্যসেবা', kind: 'expense', icon: 'heart-pulse', color: '#dc2626', essential: true },
    { id: 'cat_education', name: 'Education', nameBn: 'শিক্ষা', kind: 'expense', icon: 'graduation-cap', color: '#4f46e5', essential: true },
    { id: 'cat_shopping', name: 'Shopping', nameBn: 'কেনাকাটা', kind: 'expense', icon: 'shopping-bag', color: '#db2777', essential: false },
    { id: 'cat_entertainment', name: 'Entertainment', nameBn: 'বিনোদন', kind: 'expense', icon: 'film', color: '#9333ea', essential: false },
    { id: 'cat_subscriptions', name: 'Subscriptions', nameBn: 'সাবস্ক্রিপশন', kind: 'expense', icon: 'repeat', color: '#0891b2', essential: false },
    { id: 'cat_family', name: 'Family & Gifts', nameBn: 'পরিবার ও উপহার', kind: 'expense', icon: 'gift', color: '#e11d48', essential: true },
    { id: 'cat_fees', name: 'Fees & Charges', nameBn: 'ফি ও চার্জ', kind: 'expense', icon: 'receipt', color: '#64748b', essential: true },
    { id: 'cat_other_expense', name: 'Other Expense', nameBn: 'অন্যান্য খরচ', kind: 'expense', icon: 'tag', color: '#475569', essential: false },
    // Income categories
    { id: 'cat_salary', name: 'Salary', nameBn: 'বেতন', kind: 'income', icon: 'briefcase', color: '#059669', essential: true },
    { id: 'cat_freelance', name: 'Freelance & Bonus', nameBn: 'ফ্রিল্যান্স ও বোনাস', kind: 'income', icon: 'laptop', color: '#10b981', essential: true },
    { id: 'cat_investment', name: 'Investment Return', nameBn: 'বিনিয়োগ আয়', kind: 'income', icon: 'trending-up', color: '#0d9488', essential: true },
    { id: 'cat_other_income', name: 'Other Income', nameBn: 'অন্যান্য আয়', kind: 'income', icon: 'plus-circle', color: '#14b8a6', essential: true },
  ]

  return items.map((c) => ({
    ...c,
    userId,
    parentId: null,
    archived: false,
    createdAt: now,
    updatedAt: now,
  }))
}

export function createEmptyDataset(userId = LOCAL_USER_ID): MoneyFlowDataset {
  return {
    preferences: createDefaultPreferences(userId),
    accounts: [],
    categories: createDefaultCategories(userId),
    transactions: [],
    ledgerEntries: [],
    recurringRules: [],
    recurringOccurrences: [],
    calendarExceptions: [],
    contacts: [],
    loans: [],
    loanRepayments: [],
    budgets: [],
    savingsGoals: [],
    goalAllocations: [],
    notifications: [],
    backupRuns: [],
  }
}

export function createDefaultStarterAccounts(userId = LOCAL_USER_ID): FinancialAccount[] {
  const now = new Date().toISOString()
  return [
    {
      id: generateId('acc'),
      userId,
      name: 'Cash Wallet',
      type: 'cash',
      currency: 'BDT',
      openingBalanceMinor: 0,
      color: '#16a34a',
      includeInNetWorth: true,
      archived: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: generateId('acc'),
      userId,
      name: 'Primary Bank',
      type: 'bank',
      currency: 'BDT',
      openingBalanceMinor: 0,
      color: '#0284c7',
      includeInNetWorth: true,
      archived: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: generateId('acc'),
      userId,
      name: 'bKash',
      type: 'bkash',
      currency: 'BDT',
      openingBalanceMinor: 0,
      color: '#e11d48',
      includeInNetWorth: true,
      archived: false,
      createdAt: now,
      updatedAt: now,
    },
  ]
}

export const ACCOUNT_TYPE_META: Record<
  FinancialAccount['type'],
  { label: string; labelBn: string; color: string; isLiability: boolean }
> = {
  cash: { label: 'Cash', labelBn: 'নগদ', color: '#16a34a', isLiability: false },
  bank: { label: 'Bank Account', labelBn: 'ব্যাংক অ্যাকাউন্ট', color: '#0284c7', isLiability: false },
  bkash: { label: 'bKash', labelBn: 'বিকাশ', color: '#e11d48', isLiability: false },
  nagad: { label: 'Nagad', labelBn: 'নগদ (এমএফএস)', color: '#ea580c', isLiability: false },
  rocket: { label: 'Rocket', labelBn: 'রকেট', color: '#7c3aed', isLiability: false },
  debit_card: { label: 'Debit Card', labelBn: 'ডেবিট কার্ড', color: '#0891b2', isLiability: false },
  credit_card: { label: 'Credit Card', labelBn: 'ক্রেডিট কার্ড', color: '#be123c', isLiability: true },
  savings: { label: 'Savings Account', labelBn: 'সঞ্চয় অ্যাকাউন্ট', color: '#059669', isLiability: false },
  custom: { label: 'Custom', labelBn: 'কাস্টম', color: '#475569', isLiability: false },
}

export function getDefaultTodayKey(): string {
  return getDateKeyInTimezone(new Date(), 'Asia/Dhaka')
}
