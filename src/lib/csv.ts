import type {
  Category,
  FinancialAccount,
  MoneyFlowDataset,
  Transaction,
  TransactionType,
} from '../types/domain'
import { minorToMajor, parseAmountToMinor } from './money'
import { generateId } from './utils'

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '')
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

export function exportTransactionsToCsv(
  transactions: Transaction[],
  accounts: FinancialAccount[],
  categories: Category[],
): string {
  const accMap = new Map(accounts.map((a) => [a.id, a.name]))
  const catMap = new Map(categories.map((c) => [c.id, c.name]))
  const header = [
    'Date',
    'Type',
    'Amount',
    'Fee',
    'Interest',
    'Account',
    'To Account',
    'Category',
    'Payee',
    'Notes',
    'Tags',
  ]
  const rows = transactions
    .filter((t) => !t.deletedAt)
    .sort((a, b) => b.dateKey.localeCompare(a.dateKey))
    .map((t) => [
      t.dateKey,
      t.type,
      minorToMajor(t.amountMinor).toFixed(2),
      minorToMajor(t.feeMinor || 0).toFixed(2),
      minorToMajor(t.interestMinor || 0).toFixed(2),
      accMap.get(t.accountId) ?? t.accountId,
      t.toAccountId ? (accMap.get(t.toAccountId) ?? t.toAccountId) : '',
      t.categoryId ? (catMap.get(t.categoryId) ?? t.categoryId) : '',
      t.payee ?? '',
      t.notes ?? '',
      (t.tags ?? []).join('|'),
    ])
  return [header, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\n')
}

function parseCsvLine(line: string): string[] {
  const out: string[] = []
  let current = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"'
        i += 1
      } else if (ch === '"') {
        inQuotes = false
      } else {
        current += ch
      }
    } else if (ch === '"') {
      inQuotes = true
    } else if (ch === ',') {
      out.push(current.trim())
      current = ''
    } else {
      current += ch
    }
  }
  out.push(current.trim())
  return out
}

const VALID_TX_TYPES = new Set<TransactionType>([
  'income',
  'expense',
  'transfer',
  'loan_given',
  'loan_received',
  'loan_repayment_paid',
  'loan_repayment_received',
  'refund',
  'adjustment',
])

export function parseTransactionsCsv(
  csvText: string,
  userId: string,
  accounts: FinancialAccount[],
  categories: Category[],
): { imported: Transaction[]; skipped: number } {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
  if (lines.length < 2) return { imported: [], skipped: 0 }

  const header = parseCsvLine(lines[0]).map((h) => h.toLowerCase())
  const idx = (name: string) => header.findIndex((h) => h.includes(name))

  const dateIdx = idx('date')
  const typeIdx = idx('type')
  const amountIdx = idx('amount')
  const feeIdx = idx('fee')
  const accIdx = idx('account')
  const catIdx = idx('category')
  const payeeIdx = idx('payee')
  const notesIdx = idx('notes')

  const accByName = new Map(accounts.map((a) => [a.name.toLowerCase(), a.id]))
  const catByName = new Map(categories.map((c) => [c.name.toLowerCase(), c.id]))
  const fallbackAccId = accounts[0]?.id

  const imported: Transaction[] = []
  let skipped = 0
  const now = new Date().toISOString()

  for (let i = 1; i < lines.length; i += 1) {
    const cols = parseCsvLine(lines[i])
    const dateKey = cols[dateIdx] ?? ''
    const rawType = (cols[typeIdx] ?? 'expense').toLowerCase() as TransactionType
    const amountMinor = parseAmountToMinor(cols[amountIdx] ?? '0')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || amountMinor <= 0 || !fallbackAccId) {
      skipped += 1
      continue
    }
    const type: TransactionType = VALID_TX_TYPES.has(rawType) ? rawType : 'expense'
    const accName = (cols[accIdx] ?? '').toLowerCase()
    const catName = (cols[catIdx] ?? '').toLowerCase()
    const accountId = accByName.get(accName) ?? fallbackAccId
    const categoryId = catByName.get(catName) ?? (type === 'income' ? 'cat_other_income' : 'cat_other_expense')
    const payee = cols[payeeIdx] || null
    const notes = cols[notesIdx] || null
    const idempotencyKey = `csv:${dateKey}:${type}:${amountMinor}:${accountId}:${(payee ?? '').toLowerCase()}`

    imported.push({
      id: generateId('tx'),
      userId,
      idempotencyKey,
      type,
      amountMinor,
      feeMinor: feeIdx >= 0 ? parseAmountToMinor(cols[feeIdx] ?? '0') : 0,
      interestMinor: 0,
      accountId,
      categoryId,
      occurredAt: `${dateKey}T12:00:00.000Z`,
      dateKey,
      payee,
      notes,
      tags: ['csv-import'],
      isOfficeExpense: false,
      createdAt: now,
      updatedAt: now,
    })
  }

  return { imported, skipped }
}

export function serializeBackupJson(dataset: MoneyFlowDataset): string {
  return JSON.stringify(
    {
      format: 'moneyflow-backup',
      version: 1,
      exportedAt: new Date().toISOString(),
      data: dataset,
    },
    null,
    2,
  )
}

export function parseBackupJson(raw: string): MoneyFlowDataset {
  const parsed = JSON.parse(raw) as {
    format?: string
    version?: number
    data?: Partial<MoneyFlowDataset>
  }
  if (parsed.format !== 'moneyflow-backup' || !parsed.data) {
    throw new Error('Invalid MoneyFlow backup file format.')
  }
  if (!Array.isArray(parsed.data.accounts) || !Array.isArray(parsed.data.transactions)) {
    throw new Error('Backup file is missing required accounts or transactions arrays.')
  }
  return parsed.data as MoneyFlowDataset
}
