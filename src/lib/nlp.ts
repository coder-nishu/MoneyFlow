import type { Category, FinancialAccount, TransactionType } from '../types/domain'
import { parseAmountToMinor, toEnglishDigits } from './money'

export interface ParsedQuickEntry {
  raw: string
  type: TransactionType
  amountMinor: number
  accountId: string | null
  categoryId: string | null
  payee: string
  notes: string
  confidence: 'high' | 'medium' | 'low'
  matchedTokens: string[]
}

const INCOME_KEYWORDS = [
  'salary', 'paycheck', 'wage', 'bonus', 'freelance', 'income', 'earned',
  'dividend', 'profit', 'cashback', 'stipend', 'বেতন', 'বোনাস', 'আয়', 'আয়',
]

const REFUND_KEYWORDS = ['refund', 'returned', 'reimbursement', 'রিফান্ড', 'ফেরত']

const CATEGORY_KEYWORDS: Array<{ categoryId: string; keywords: string[] }> = [
  { categoryId: 'cat_office_food', keywords: ['office lunch', 'office food', 'canteen', 'অফিস খাবার'] },
  { categoryId: 'cat_office_transport', keywords: ['office bus', 'office commute', 'office rickshaw', 'অফিস যাতায়াত'] },
  { categoryId: 'cat_food', keywords: ['lunch', 'dinner', 'breakfast', 'food', 'meal', 'tea', 'coffee', 'snack', 'burger', 'pizza', 'biryani', 'biriyani', 'restaurant', 'cafe', 'kacchi', 'khana', 'চা', 'কফি', 'খাবার', 'নাস্তা', 'দুপুরের'] },
  { categoryId: 'cat_transport', keywords: ['rickshaw', 'bus', 'uber', 'pathao', 'cng', 'taxi', 'train', 'metro', 'mrt', 'fuel', 'petrol', 'octane', 'gas', 'fare', 'commute', 'ride', 'bike', 'car', 'রিকশা', 'বাস', 'সিএনজি', 'মেট্রো', 'ভাড়া', 'ভাড়া'] },
  { categoryId: 'cat_groceries', keywords: ['grocery', 'groceries', 'bazar', 'bazaar', 'market', 'vegetables', 'rice', 'fish', 'meat', 'milk', 'eggs', 'shwapno', 'chaldal', 'বাজার', 'সবজি', 'চাল', 'মাছ', 'দুধ'] },
  { categoryId: 'cat_rent', keywords: ['rent', 'house rent', 'flat', 'hostel', 'ভাড়া', 'বাসা'] },
  { categoryId: 'cat_utilities', keywords: ['electricity', 'electric', 'water', 'gas bill', 'desco', 'dpdc', 'wasa', 'titas', 'utility', 'bill', 'বিদ্যুৎ', 'পানি', 'গ্যাস', 'বিল'] },
  { categoryId: 'cat_internet', keywords: ['wifi', 'internet', 'broadband', 'mobile', 'recharge', 'data', 'gp', 'grameenphone', 'robi', 'banglalink', 'teletalk', 'ইন্টারনেট', 'রিচার্জ', 'ওয়াইফাই'] },
  { categoryId: 'cat_health', keywords: ['doctor', 'medicine', 'pharmacy', 'hospital', 'clinic', 'health', 'blood test', 'lab test', 'medical test', 'checkup', 'ওষুধ', 'ডাক্তার', 'হাসপাতাল'] },
  { categoryId: 'cat_education', keywords: ['book', 'books', 'course', 'tuition', 'exam', 'class', 'school', 'university', 'বই', 'কোর্স', 'টিউশন'] },
  { categoryId: 'cat_shopping', keywords: ['shirt', 'pant', 'shoe', 'shoes', 'clothes', 'shopping', 'daraz', 'gadget', 'dress', 'কেনাকাটা', 'শার্ট', 'জুতা'] },
  { categoryId: 'cat_entertainment', keywords: ['movie', 'cinema', 'game', 'concert', 'hangout', 'outing', 'ticket', 'সিনেমা', 'মুভি'] },
  { categoryId: 'cat_subscriptions', keywords: ['netflix', 'spotify', 'youtube', 'icloud', 'google', 'subscription', 'saas', 'sub', 'chatgpt', 'openai'] },
  { categoryId: 'cat_family', keywords: ['gift', 'family', 'parents', 'mom', 'dad', 'mother', 'father', 'home', 'charity', 'zakat', 'উপহার', 'পরিবার'] },
  { categoryId: 'cat_salary', keywords: ['salary', 'paycheck', 'wage', 'বেতন'] },
  { categoryId: 'cat_freelance', keywords: ['freelance', 'bonus', 'client', 'project', 'ফ্রিল্যান্স', 'বোনাস'] },
  { categoryId: 'cat_investment', keywords: ['dividend', 'interest', 'profit', 'investment', 'dps', 'fdr', 'বিনিয়োগ'] },
]

const ACCOUNT_TYPE_ALIASES: Record<string, string[]> = {
  cash: ['cash', 'pocket', 'wallet', 'নগদ', 'ক্যাশ'],
  bkash: ['bkash', 'b-kash', 'বিকাশ'],
  nagad: ['nagad', 'নগদ'],
  rocket: ['rocket', 'dbbl rocket', 'রকেট'],
  bank: ['bank', 'city', 'brac', 'dbbl', 'ebl', 'islami', 'ucb', 'mtb', 'bdt bank', 'ব্যাংক'],
  credit_card: ['credit', 'credit card', 'visa', 'mastercard', 'amex', 'ক্রেডিট'],
  debit_card: ['debit', 'debit card', 'atm', 'card', 'কার্ড'],
  savings: ['savings', 'dps', 'fdr', 'সঞ্চয়', 'সঞ্চয়'],
}

/**
 * Parses natural language quick expense/income entries locally without any paid AI API.
 * Examples:
 * - "Lunch 150 cash"
 * - "Rickshaw 60 bKash"
 * - "Salary 35000 bank"
 * - "রিকশা ৬০ বিকাশ"
 */
export function parseNaturalEntry(
  raw: string,
  accounts: FinancialAccount[],
  categories: Category[],
): ParsedQuickEntry {
  const cleaned = toEnglishDigits(raw).trim()
  const lower = cleaned.toLowerCase()
  const matchedTokens: string[] = []

  // Extract first numeric amount (supports commas, decimals, optional ৳/tk/bdt suffix)
  const amountMatch = cleaned.match(/(?:৳|tk\.?|bdt)?\s*(\d{1,3}(?:,\d{2,3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)\s*(?:৳|tk\.?|bdt|taka)?/i)
  const amountMinor = amountMatch ? parseAmountToMinor(amountMatch[1]) : 0
  if (amountMatch) matchedTokens.push(amountMatch[0].trim())

  // Detect type
  let type: TransactionType = 'expense'
  if (REFUND_KEYWORDS.some((kw) => lower.includes(kw))) {
    type = 'refund'
  } else if (INCOME_KEYWORDS.some((kw) => lower.includes(kw))) {
    type = 'income'
  }

  // Match account by exact account name first, then by type alias
  const activeAccounts = accounts.filter((a) => !a.archived)
  let matchedAccount: FinancialAccount | undefined

  const sortedByNameLen = [...activeAccounts].sort((a, b) => b.name.length - a.name.length)
  for (const acc of sortedByNameLen) {
    const accLower = acc.name.toLowerCase()
    if (accLower && lower.includes(accLower)) {
      matchedAccount = acc
      matchedTokens.push(acc.name)
      break
    }
  }
  if (!matchedAccount) {
    for (const acc of activeAccounts) {
      const aliases = ACCOUNT_TYPE_ALIASES[acc.type] ?? []
      const hit = aliases.find((alias) => lower.includes(alias))
      if (hit) {
        matchedAccount = acc
        matchedTokens.push(hit)
        break
      }
    }
  }
  if (!matchedAccount && activeAccounts.length > 0) {
    matchedAccount = activeAccounts[0]
  }

  // Match category by user category name first, then keyword dictionary
  let categoryId: string | null = null
  const matchingKindCategories = categories.filter(
    (c) => !c.archived && (type === 'income' ? c.kind !== 'expense' : c.kind !== 'income'),
  )
  for (const cat of matchingKindCategories) {
    const catLower = cat.name.toLowerCase()
    if (lower.includes(catLower) || (cat.nameBn && raw.includes(cat.nameBn))) {
      categoryId = cat.id
      break
    }
  }
  if (!categoryId) {
    for (const entry of CATEGORY_KEYWORDS) {
      if (entry.keywords.some((kw) => lower.includes(kw))) {
        const exists = categories.find((c) => c.id === entry.categoryId && !c.archived)
        if (exists) {
          categoryId = exists.id
          break
        }
      }
    }
  }
  if (!categoryId) {
    categoryId = type === 'income' ? 'cat_other_income' : 'cat_other_expense'
  }

  // Build concise payee/note by removing matched amount and account token
  let titleText = cleaned
  if (amountMatch) {
    titleText = titleText.replace(amountMatch[0], ' ')
  }
  if (matchedAccount) {
    const aliases = [matchedAccount.name, ...(ACCOUNT_TYPE_ALIASES[matchedAccount.type] ?? [])]
    for (const alias of aliases) {
      const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      titleText = titleText.replace(new RegExp(`\\b${escaped}\\b`, 'i'), ' ')
    }
  }
  titleText = titleText.replace(/\s+/g, ' ').replace(/^[\s,-]+|[\s,-]+$/g, '').trim()
  const payee = titleText ? titleText.charAt(0).toUpperCase() + titleText.slice(1) : raw.trim()

  const confidence: ParsedQuickEntry['confidence'] =
    amountMinor > 0 && matchedAccount && categoryId !== 'cat_other_expense'
      ? 'high'
      : amountMinor > 0
        ? 'medium'
        : 'low'

  return {
    raw,
    type,
    amountMinor,
    accountId: matchedAccount?.id ?? null,
    categoryId,
    payee,
    notes: raw.trim(),
    confidence,
    matchedTokens,
  }
}
