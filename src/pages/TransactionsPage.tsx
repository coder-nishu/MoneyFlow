import {
  Copy,
  Download,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { QuickEntryModal } from '../components/QuickEntryModal'
import {
  Badge,
  Button,
  Card,
  CardContent,
  Input,
  Select,
} from '../components/ui'
import { exportTransactionsToCsv, parseTransactionsCsv } from '../lib/csv'
import { formatMoney } from '../lib/money'
import { downloadTextFile, formatShortDate } from '../lib/utils'
import { useMoneyFlow } from '../store/MoneyFlowContext'
import type { Transaction } from '../types/domain'

const PAGE_SIZE = 20

export function TransactionsPage() {
  const {
    dataset,
    userId,
    deleteTransaction,
    createTransaction,
  } = useMoneyFlow()

  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [accountFilter, setAccountFilter] = useState('all')
  const [sortBy, setSortBy] = useState<'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc'>('date_desc')
  const [page, setPage] = useState(1)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingTx, setEditingTx] = useState<Transaction | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const accMap = useMemo(() => new Map(dataset.accounts.map((a) => [a.id, a])), [dataset.accounts])
  const catMap = useMemo(() => new Map(dataset.categories.map((c) => [c.id, c])), [dataset.categories])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = dataset.transactions.filter((tx) => {
      if (tx.deletedAt) return false
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false
      if (accountFilter !== 'all' && tx.accountId !== accountFilter && tx.toAccountId !== accountFilter) return false
      if (q) {
        const hay = [
          tx.payee ?? '',
          tx.notes ?? '',
          catMap.get(tx.categoryId ?? '')?.name ?? '',
          accMap.get(tx.accountId)?.name ?? '',
          (tx.tags ?? []).join(' '),
        ]
          .join(' ')
          .toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })

    return list.sort((a, b) => {
      switch (sortBy) {
        case 'date_desc':
          return b.dateKey.localeCompare(a.dateKey) || b.createdAt.localeCompare(a.createdAt)
        case 'date_asc':
          return a.dateKey.localeCompare(b.dateKey) || a.createdAt.localeCompare(b.createdAt)
        case 'amount_desc':
          return b.amountMinor - a.amountMinor
        case 'amount_asc':
          return a.amountMinor - b.amountMinor
      }
    })
  }, [dataset.transactions, search, typeFilter, accountFilter, sortBy, catMap, accMap])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  const fmt = (minor: number) =>
    formatMoney(minor, {
      currency: dataset.preferences.currency,
      locale: dataset.preferences.language,
      hide: dataset.preferences.hideBalances,
    })

  const handleExportCsv = () => {
    const csv = exportTransactionsToCsv(filtered, dataset.accounts, dataset.categories)
    downloadTextFile(`moneyflow-transactions-${new Date().toISOString().slice(0, 10)}.csv`, csv, 'text/csv;charset=utf-8')
    toast.success(`Exported ${filtered.length} transactions to CSV`)
  }

  const handleImportCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const text = await file.text()
    const { imported, skipped } = parseTransactionsCsv(text, userId, dataset.accounts, dataset.categories)
    let created = 0
    for (const tx of imported) {
      const res = await createTransaction({
        type: tx.type,
        amountMinor: tx.amountMinor,
        feeMinor: tx.feeMinor,
        accountId: tx.accountId,
        categoryId: tx.categoryId,
        dateKey: tx.dateKey,
        payee: tx.payee,
        notes: tx.notes,
        tags: tx.tags,
        idempotencyKey: tx.idempotencyKey,
      })
      if (res) created += 1
    }
    toast.success(`Imported ${created} transactions (${skipped} skipped)`)
    e.target.value = ''
  }

  return (
    <div className="animate-fade-in space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Transactions</h1>
          <p className="text-xs text-slate-500">{filtered.length} matching records</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input ref={fileRef} type="file" accept=".csv" className="hidden" onChange={handleImportCsv} />
          <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
            <Upload className="h-3.5 w-3.5" /> Import CSV
          </Button>
          <Button variant="outline" size="sm" onClick={handleExportCsv}>
            <Download className="h-3.5 w-3.5" /> Export CSV
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setEditingTx(null)
              setModalOpen(true)
            }}
          >
            <Plus className="h-3.5 w-3.5" /> New
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="grid gap-3 pt-4 pb-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <Input
              id="tx-filter-search"
              name="txSearch"
              aria-label="Search transactions"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              placeholder="Search payee, note, tag..."
              className="pl-9"
            />
          </div>
          <Select
            id="tx-filter-type"
            name="txType"
            aria-label="Filter by transaction type"
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value)
              setPage(1)
            }}
          >
            <option value="all">All Types</option>
            <option value="expense">Expense</option>
            <option value="income">Income</option>
            <option value="transfer">Move Between Wallets</option>
            <option value="refund">Refund</option>
            <option value="loan_given">Gave a Loan</option>
            <option value="loan_received">Took a Loan</option>
            <option value="loan_repayment_paid">Paid Back a Loan</option>
            <option value="loan_repayment_received">Collected a Loan</option>
            <option value="adjustment">Fix Balance (+ / -)</option>
          </Select>
          <Select
            id="tx-filter-account"
            name="txAccount"
            aria-label="Filter by account"
            value={accountFilter}
            onChange={(e) => {
              setAccountFilter(e.target.value)
              setPage(1)
            }}
          >
            <option value="all">All Accounts</option>
            {dataset.accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </Select>
          <Select
            id="tx-filter-sort"
            name="txSort"
            aria-label="Sort transactions"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          >
            <option value="date_desc">Newest First</option>
            <option value="date_asc">Oldest First</option>
            <option value="amount_desc">Highest Amount</option>
            <option value="amount_asc">Lowest Amount</option>
          </Select>
        </CardContent>
      </Card>

      {/* Transaction Table */}
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-100 text-xs text-slate-500 dark:border-slate-800">
              <tr>
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Description</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium">Account</th>
                <th className="px-4 py-3 text-right font-medium">Amount</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-xs text-slate-400">
                    No transactions match your filters.
                  </td>
                </tr>
              ) : (
                paginated.map((tx) => {
                  const cat = tx.categoryId ? catMap.get(tx.categoryId) : undefined
                  const acc = accMap.get(tx.accountId)
                  const toAcc = tx.toAccountId ? accMap.get(tx.toAccountId) : undefined
                  const isCredit =
                    tx.type === 'income' || tx.type === 'refund' || tx.type === 'loan_repayment_received'
                  const isNeutral = tx.type === 'transfer' || tx.type === 'adjustment'
                  return (
                    <tr key={tx.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="px-4 py-3 text-xs whitespace-nowrap text-slate-500">
                        {formatShortDate(tx.dateKey)}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900 dark:text-slate-100">
                          {tx.payee || cat?.name || tx.type.replace(/_/g, ' ')}
                        </p>
                        {tx.notes && (
                          <p className="max-w-xs truncate text-[11px] text-slate-500">{tx.notes}</p>
                        )}
                        {tx.tags && tx.tags.length > 0 && (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {tx.tags.map((tag) => (
                              <Badge key={tag} variant="neutral" className="text-[10px]">
                                #{tag}
                              </Badge>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {tx.splits && tx.splits.length > 0 ? (
                          <Badge variant="info">Split ({tx.splits.length})</Badge>
                        ) : cat ? (
                          <span className="inline-flex items-center gap-1.5">
                            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: cat.color }} />
                            {cat.name}
                          </span>
                        ) : (
                          <Badge variant="neutral" className="capitalize">
                            {tx.type.replace(/_/g, ' ')}
                          </Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                        {acc?.name ?? 'Account'}
                        {toAcc ? ` → ${toAcc.name}` : ''}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold whitespace-nowrap tabular-nums">
                        <span
                          className={
                            isNeutral
                              ? 'text-slate-600 dark:text-slate-300'
                              : isCredit
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                          }
                        >
                          {isNeutral ? '' : isCredit ? '+' : '-'}
                          {fmt(tx.amountMinor)}
                        </span>
                        {tx.feeMinor > 0 && (
                          <p className="text-[10px] font-normal text-slate-400">
                            Fee: {fmt(tx.feeMinor)}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          title="Duplicate"
                          onClick={async () => {
                            await createTransaction({
                              type: tx.type,
                              amountMinor: tx.amountMinor,
                              feeMinor: tx.feeMinor,
                              interestMinor: tx.interestMinor,
                              accountId: tx.accountId,
                              toAccountId: tx.toAccountId,
                              categoryId: tx.categoryId,
                              dateKey: tx.dateKey,
                              payee: tx.payee,
                              notes: tx.notes,
                              tags: tx.tags,
                            })
                            toast.success('Transaction duplicated')
                          }}
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          title="Edit"
                          onClick={() => {
                            setEditingTx(tx)
                            setModalOpen(true)
                          }}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          title="Delete"
                          onClick={() => void deleteTransaction(tx.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                        </Button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs dark:border-slate-800">
            <span className="text-slate-500">
              Page {page} of {totalPages}
            </span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Previous
              </Button>
              <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>

      <QuickEntryModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false)
          setEditingTx(null)
        }}
        editingTx={editingTx}
      />
    </div>
  )
}
