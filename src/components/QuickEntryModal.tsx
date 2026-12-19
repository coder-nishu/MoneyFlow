import { Plus, Sparkles, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { formatMoney, minorToInputString, parseAmountToMinor } from '../lib/money'
import { parseNaturalEntry } from '../lib/nlp'
import { useMoneyFlow } from '../store/MoneyFlowContext'
import type { Transaction, TransactionSplit, TransactionType } from '../types/domain'
import { Badge, Button, Input, Label, Modal, Select, Textarea } from './ui'

const TX_TYPE_OPTIONS: Array<{ value: TransactionType; label: string }> = [
  { value: 'expense', label: 'Expense' },
  { value: 'income', label: 'Income' },
  { value: 'transfer', label: 'Transfer' },
  { value: 'refund', label: 'Refund' },
  { value: 'loan_given', label: 'Loan Given' },
  { value: 'loan_received', label: 'Loan Received' },
  { value: 'loan_repayment_paid', label: 'Loan Repayment (Paid)' },
  { value: 'loan_repayment_received', label: 'Loan Repayment (Received)' },
  { value: 'adjustment', label: 'Balance Adjustment' },
]

export function QuickEntryModal({
  open,
  onClose,
  editingTx,
}: {
  open: boolean
  onClose: () => void
  editingTx?: Transaction | null
}) {
  const { dataset, todayKey, createTransaction, updateTransaction } = useMoneyFlow()
  const activeAccounts = useMemo(
    () => dataset.accounts.filter((a) => !a.archived),
    [dataset.accounts],
  )
  const activeCategories = useMemo(
    () => dataset.categories.filter((c) => !c.archived),
    [dataset.categories],
  )

  const [mode, setMode] = useState<'natural' | 'form'>('natural')
  const [nlText, setNlText] = useState('')
  const [type, setType] = useState<TransactionType>('expense')
  const [amount, setAmount] = useState('')
  const [fee, setFee] = useState('')
  const [interest, setInterest] = useState('')
  const [accountId, setAccountId] = useState('')
  const [toAccountId, setToAccountId] = useState('')
  const [categoryId, setCategoryId] = useState('cat_food')
  const [dateKey, setDateKey] = useState(todayKey)
  const [payee, setPayee] = useState('')
  const [notes, setNotes] = useState('')
  const [tagsText, setTagsText] = useState('')
  const [receiptName, setReceiptName] = useState('')
  const [isOfficeExpense, setIsOfficeExpense] = useState(false)
  const [useSplits, setUseSplits] = useState(false)
  const [splits, setSplits] = useState<Array<{ categoryId: string; amount: string }>>([])

  useEffect(() => {
    if (!open) return
    if (editingTx) {
      setMode('form')
      setType(editingTx.type)
      setAmount(minorToInputString(editingTx.amountMinor))
      setFee(editingTx.feeMinor ? minorToInputString(editingTx.feeMinor) : '')
      setInterest(editingTx.interestMinor ? minorToInputString(editingTx.interestMinor) : '')
      setAccountId(editingTx.accountId)
      setToAccountId(editingTx.toAccountId ?? '')
      setCategoryId(editingTx.categoryId ?? 'cat_other_expense')
      setDateKey(editingTx.dateKey)
      setPayee(editingTx.payee ?? '')
      setNotes(editingTx.notes ?? '')
      setTagsText((editingTx.tags ?? []).join(', '))
      setReceiptName(editingTx.receiptName ?? '')
      setIsOfficeExpense(editingTx.isOfficeExpense)
      if (editingTx.splits && editingTx.splits.length > 0) {
        setUseSplits(true)
        setSplits(
          editingTx.splits.map((s) => ({
            categoryId: s.categoryId,
            amount: minorToInputString(s.amountMinor),
          })),
        )
      } else {
        setUseSplits(false)
        setSplits([])
      }
    } else {
      setMode('natural')
      setNlText('')
      setType('expense')
      setAmount('')
      setFee('')
      setInterest('')
      setAccountId(activeAccounts[0]?.id ?? '')
      setToAccountId(activeAccounts[1]?.id ?? '')
      setCategoryId('cat_food')
      setDateKey(todayKey)
      setPayee('')
      setNotes('')
      setTagsText('')
      setReceiptName('')
      setIsOfficeExpense(false)
      setUseSplits(false)
      setSplits([])
    }
  }, [open, editingTx, activeAccounts, todayKey])

  const parsed = useMemo(() => {
    if (!nlText.trim()) return null
    return parseNaturalEntry(nlText, activeAccounts, activeCategories)
  }, [nlText, activeAccounts, activeCategories])

  const filteredCategories = useMemo(() => {
    if (type === 'income') return activeCategories.filter((c) => c.kind !== 'expense')
    if (type === 'expense' || type === 'refund') {
      return activeCategories.filter((c) => c.kind !== 'income')
    }
    return activeCategories
  }, [activeCategories, type])

  const handleConfirmNatural = async () => {
    if (!parsed || parsed.amountMinor <= 0 || !parsed.accountId) {
      toast.error('Please enter an amount and ensure at least one account exists')
      return
    }
    await createTransaction({
      type: parsed.type,
      amountMinor: parsed.amountMinor,
      accountId: parsed.accountId,
      categoryId: parsed.categoryId,
      dateKey: todayKey,
      payee: parsed.payee,
      notes: parsed.notes,
      isOfficeExpense:
        parsed.categoryId === 'cat_office_food' || parsed.categoryId === 'cat_office_transport',
    })
    toast.success('Transaction saved')
    onClose()
  }

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!accountId) {
      toast.error('Please create/select an account first')
      return
    }
    const amountMinor = parseAmountToMinor(amount)
    if (type !== 'adjustment' && amountMinor <= 0) {
      toast.error('Amount must be greater than zero')
      return
    }
    if (type === 'transfer' && (!toAccountId || toAccountId === accountId)) {
      toast.error('Please choose a different destination account')
      return
    }

    let finalSplits: TransactionSplit[] | null = null
    if (type === 'expense' && useSplits && splits.length > 0) {
      finalSplits = splits
        .map((s) => ({ categoryId: s.categoryId, amountMinor: parseAmountToMinor(s.amount) }))
        .filter((s) => s.amountMinor > 0)
      const splitSum = finalSplits.reduce((a, b) => a + b.amountMinor, 0)
      if (splitSum !== amountMinor) {
        toast.error('Split amounts must add up exactly to the total transaction amount')
        return
      }
    }

    const tags = tagsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)

    if (editingTx) {
      await updateTransaction({
        ...editingTx,
        type,
        amountMinor,
        feeMinor: parseAmountToMinor(fee),
        interestMinor: parseAmountToMinor(interest),
        accountId,
        toAccountId: type === 'transfer' ? toAccountId : null,
        categoryId: type === 'transfer' || type === 'adjustment' ? null : categoryId,
        dateKey,
        payee: payee || null,
        notes: notes || null,
        tags,
        splits: finalSplits,
        isOfficeExpense,
        receiptName: receiptName || null,
      })
      toast.success('Transaction updated')
    } else {
      await createTransaction({
        type,
        amountMinor,
        feeMinor: parseAmountToMinor(fee),
        interestMinor: parseAmountToMinor(interest),
        accountId,
        toAccountId: type === 'transfer' ? toAccountId : null,
        categoryId: type === 'transfer' || type === 'adjustment' ? null : categoryId,
        dateKey,
        payee: payee || null,
        notes: notes || null,
        tags,
        splits: finalSplits,
        isOfficeExpense,
        receiptName: receiptName || null,
      })
      toast.success('Transaction added')
    }
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingTx ? 'Edit Transaction' : 'Quick Add Transaction'}
      description={
        activeAccounts.length === 0
          ? 'Create an account first in Accounts or run Onboarding.'
          : 'Log an expense in under 5 seconds using natural language or the full form.'
      }
      maxWidth="max-w-lg"
    >
      {!editingTx && (
        <div className="mb-4 flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setMode('natural')}
            className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition ${
              mode === 'natural'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 text-teal-600" />
            Smart Text Entry
          </button>
          <button
            type="button"
            onClick={() => setMode('form')}
            className={`flex-1 cursor-pointer rounded-md py-1.5 text-xs font-medium transition ${
              mode === 'form'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
            }`}
          >
            Detailed Form
          </button>
        </div>
      )}

      {mode === 'natural' && !editingTx ? (
        <div className="space-y-4">
          <div>
            <Label htmlFor="nl-entry">Type naturally (English or বাংলা)</Label>
            <Input
              id="nl-entry"
              autoFocus
              value={nlText}
              onChange={(e) => setNlText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && parsed && parsed.amountMinor > 0) {
                  e.preventDefault()
                  void handleConfirmNatural()
                }
              }}
              placeholder='e.g. "Lunch 150 cash" or "Rickshaw 60 bKash"'
              className="h-11 text-base"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {['Lunch 150 cash', 'Rickshaw 60 bKash', 'Salary 35000 bank', 'Tea 25 cash'].map(
                (ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => setNlText(ex)}
                    className="cursor-pointer rounded-full border border-slate-200 px-2.5 py-0.5 text-[11px] text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
                  >
                    {ex}
                  </button>
                ),
              )}
            </div>
          </div>

          {parsed && (
            <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-4 dark:border-teal-900/60 dark:bg-teal-950/20">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-teal-800 dark:text-teal-300">
                  Confirmation Preview (Local Parser)
                </span>
                <Badge
                  variant={
                    parsed.confidence === 'high'
                      ? 'success'
                      : parsed.confidence === 'medium'
                        ? 'warning'
                        : 'danger'
                  }
                >
                  {parsed.confidence} match
                </Badge>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-slate-500">Type:</span>{' '}
                  <strong className="capitalize text-slate-900 dark:text-slate-100">
                    {parsed.type}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">Amount:</span>{' '}
                  <strong className="tabular-nums text-slate-900 dark:text-slate-100">
                    {formatMoney(parsed.amountMinor, { currency: dataset.preferences.currency })}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">Account:</span>{' '}
                  <strong className="text-slate-900 dark:text-slate-100">
                    {activeAccounts.find((a) => a.id === parsed.accountId)?.name ?? 'None'}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">Category:</span>{' '}
                  <strong className="text-slate-900 dark:text-slate-100">
                    {activeCategories.find((c) => c.id === parsed.categoryId)?.name ?? 'Other'}
                  </strong>
                </div>
                <div className="col-span-2">
                  <span className="text-slate-500">Description:</span>{' '}
                  <strong className="text-slate-900 dark:text-slate-100">{parsed.payee}</strong>
                </div>
              </div>
              <div className="mt-4 flex justify-end gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setType(parsed.type)
                    setAmount(minorToInputString(parsed.amountMinor))
                    if (parsed.accountId) setAccountId(parsed.accountId)
                    if (parsed.categoryId) setCategoryId(parsed.categoryId)
                    setPayee(parsed.payee)
                    setNotes(parsed.notes)
                    setMode('form')
                  }}
                >
                  Edit Details
                </Button>
                <Button
                  size="sm"
                  disabled={parsed.amountMinor <= 0 || !parsed.accountId}
                  onClick={handleConfirmNatural}
                >
                  Confirm & Save
                </Button>
              </div>
            </div>
          )}

          {/* One-tap presets from user settings */}
          {(dataset.preferences.dailyTransportMinor > 0 || dataset.preferences.dailyFoodMinor > 0) && (
            <div>
              <p className="mb-1.5 text-[11px] font-medium text-slate-500">Office Presets</p>
              <div className="flex flex-wrap gap-2">
                {dataset.preferences.dailyTransportMinor > 0 && activeAccounts[0] && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={async () => {
                      await createTransaction({
                        type: 'expense',
                        amountMinor: dataset.preferences.dailyTransportMinor,
                        accountId: activeAccounts[0].id,
                        categoryId: 'cat_office_transport',
                        dateKey: todayKey,
                        payee: 'Office Commute',
                        isOfficeExpense: true,
                      })
                      toast.success('Office commute logged')
                      onClose()
                    }}
                  >
                    Commute{' '}
                    {formatMoney(dataset.preferences.dailyTransportMinor, {
                      currency: dataset.preferences.currency,
                    })}
                  </Button>
                )}
                {dataset.preferences.dailyFoodMinor > 0 && activeAccounts[0] && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={async () => {
                      await createTransaction({
                        type: 'expense',
                        amountMinor: dataset.preferences.dailyFoodMinor,
                        accountId: activeAccounts[0].id,
                        categoryId: 'cat_office_food',
                        dateKey: todayKey,
                        payee: 'Office Food',
                        isOfficeExpense: true,
                      })
                      toast.success('Office food logged')
                      onClose()
                    }}
                  >
                    Office Food{' '}
                    {formatMoney(dataset.preferences.dailyFoodMinor, {
                      currency: dataset.preferences.currency,
                    })}
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={handleSubmitForm} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="tx-type">Type</Label>
              <Select
                id="tx-type"
                value={type}
                onChange={(e) => setType(e.target.value as TransactionType)}
              >
                {TX_TYPE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="tx-amount">Amount ({dataset.preferences.currency})</Label>
              <Input
                id="tx-amount"
                inputMode="decimal"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="tx-account">
                {type === 'transfer' ? 'From Account' : 'Account'}
              </Label>
              <Select
                id="tx-account"
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                required
              >
                {activeAccounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </Select>
            </div>

            {type === 'transfer' ? (
              <div>
                <Label htmlFor="tx-to-account">To Account</Label>
                <Select
                  id="tx-to-account"
                  value={toAccountId}
                  onChange={(e) => setToAccountId(e.target.value)}
                  required
                >
                  {activeAccounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </Select>
              </div>
            ) : type !== 'adjustment' ? (
              <div>
                <Label htmlFor="tx-category">Category</Label>
                <Select
                  id="tx-category"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                >
                  {filteredCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </div>
            ) : (
              <div>
                <Label htmlFor="tx-date-adj">Date</Label>
                <Input
                  id="tx-date-adj"
                  type="date"
                  value={dateKey}
                  onChange={(e) => setDateKey(e.target.value)}
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="tx-date">Date</Label>
              <Input
                id="tx-date"
                type="date"
                value={dateKey}
                onChange={(e) => setDateKey(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="tx-payee">Payee / Description</Label>
              <Input
                id="tx-payee"
                value={payee}
                onChange={(e) => setPayee(e.target.value)}
                placeholder="e.g. Shwapno, Rickshaw"
              />
            </div>
          </div>

          {(type === 'transfer' || type.startsWith('loan')) && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="tx-fee">Fee (recorded separately as expense)</Label>
                <Input
                  id="tx-fee"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={fee}
                  onChange={(e) => setFee(e.target.value)}
                />
              </div>
              {type.includes('repayment') && (
                <div>
                  <Label htmlFor="tx-interest">Interest portion</Label>
                  <Input
                    id="tx-interest"
                    inputMode="decimal"
                    placeholder="0.00"
                    value={interest}
                    onChange={(e) => setInterest(e.target.value)}
                  />
                </div>
              )}
            </div>
          )}

          {type === 'expense' && (
            <div className="space-y-2 rounded-lg border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/40">
              <div className="flex items-center justify-between">
                <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={useSplits}
                    onChange={(e) => {
                      setUseSplits(e.target.checked)
                      if (e.target.checked && splits.length === 0) {
                        setSplits([
                          { categoryId, amount: amount },
                          { categoryId: 'cat_other_expense', amount: '' },
                        ])
                      }
                    }}
                    className="rounded border-slate-300"
                  />
                  Split across multiple categories
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={isOfficeExpense}
                    onChange={(e) => setIsOfficeExpense(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Office expense
                </label>
              </div>
              {useSplits && (
                <div className="space-y-2 pt-2">
                  {splits.map((s, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <Select
                        value={s.categoryId}
                        onChange={(e) =>
                          setSplits((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, categoryId: e.target.value } : row,
                            ),
                          )
                        }
                      >
                        {filteredCategories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </Select>
                      <Input
                        className="w-28"
                        placeholder="Amount"
                        value={s.amount}
                        onChange={(e) =>
                          setSplits((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, amount: e.target.value } : row,
                            ),
                          )
                        }
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setSplits((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                      </Button>
                    </div>
                  ))}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setSplits((prev) => [
                        ...prev,
                        { categoryId: 'cat_other_expense', amount: '' },
                      ])
                    }
                  >
                    <Plus className="h-3.5 w-3.5" /> Add split row
                  </Button>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="tx-tags">Tags (comma separated)</Label>
              <Input
                id="tx-tags"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="office, lunch"
              />
            </div>
            <div>
              <Label htmlFor="tx-receipt">Receipt reference (optional)</Label>
              <Input
                id="tx-receipt"
                value={receiptName}
                onChange={(e) => setReceiptName(e.target.value)}
                placeholder="invoice-123.jpg"
              />
            </div>
          </div>

          <div>
            <Label htmlFor="tx-notes">Notes</Label>
            <Textarea
              id="tx-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional note..."
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit">{editingTx ? 'Save Changes' : 'Add Transaction'}</Button>
          </div>
        </form>
      )}
    </Modal>
  )
}
