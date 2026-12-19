import { eq } from 'drizzle-orm'
import type { DbClient } from '../../db/index.js'
import { categories } from '../../db/schema.js'

export const DEFAULT_CATEGORIES = [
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
  { id: 'cat_salary', name: 'Salary', nameBn: 'বেতন', kind: 'income', icon: 'briefcase', color: '#059669', essential: true },
  { id: 'cat_freelance', name: 'Freelance & Bonus', nameBn: 'ফ্রিল্যান্স ও বোনাস', kind: 'income', icon: 'laptop', color: '#10b981', essential: true },
  { id: 'cat_investment', name: 'Investment Return', nameBn: 'বিনিয়োগ আয়', kind: 'income', icon: 'trending-up', color: '#0d9488', essential: true },
  { id: 'cat_other_income', name: 'Other Income', nameBn: 'অন্যান্য আয়', kind: 'income', icon: 'plus-circle', color: '#14b8a6', essential: true },
] as const

/**
 * Ensures the 20 default categories exist for a user so foreign keys on
 * `transactions.category_id` never fail when syncing new transactions.
 */
export async function ensureDefaultCategoriesForUser(db: DbClient, userId: string): Promise<void> {
  const existing = await db
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.userId, userId))
    .limit(1)

  if (existing.length > 0) return

  await db
    .insert(categories)
    .values(
      DEFAULT_CATEGORIES.map((c) => ({
        ...c,
        userId,
        parentId: null,
        archived: false,
      })),
    )
    .onConflictDoNothing()
}
