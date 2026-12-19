import {
  Archive,
  ArrowLeftRight,
  Pencil,
  Plus,
  Scale,
  Trash2,
  Wallet,
} from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import {
  Badge,
  Button,
  Card,
  CardContent,
  ConfirmDialog,
  EmptyState,
  HelpTip,
  Input,
  Label,
  Modal,
  Select,
} from '../components/ui'
import { ACCOUNT_TYPE_META } from '../lib/defaults'
import { formatMoney, minorToInputString, parseAmountToMinor } from '../lib/money'
import { useMoneyFlow } from '../store/MoneyFlowContext'
import type { AccountType, FinancialAccount } from '../types/domain'

export function AccountsPage() {
  const {
    dataset,
    t,
    todayKey,
    accountBalances,
    upsertAccount,
    deleteAccount,
    reconcileAccount,
    createTransaction,
    loadSampleData,
  } = useMoneyFlow()

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<FinancialAccount | null>(null)
  const [reconcileTarget, setReconcileTarget] = useState<FinancialAccount | null>(null)
  const [reconcileAmount, setReconcileAmount] = useState('')
  const [transferOpen, setTransferOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<FinancialAccount | null>(null)

  const [name, setName] = useState('')
  const [type, setType] = useState<AccountType>('bank')
  const [opening, setOpening] = useState('')
  const [institution, setInstitution] = useState('')
  const [lastFour, setLastFour] = useState('')
  const [color, setColor] = useState('#0284c7')
  const [creditLimit, setCreditLimit] = useState('')
  const [includeInNetWorth, setIncludeInNetWorth] = useState(true)

  const [txFrom, setTxFrom] = useState('')
  const [txTo, setTxTo] = useState('')
  const [txAmount, setTxAmount] = useState('')
  const [txFee, setTxFee] = useState('')

  const fmt = (minor: number) =>
    formatMoney(minor, {
      currency: dataset.preferences.currency,
      locale: dataset.preferences.language,
      hide: dataset.preferences.hideBalances,
    })

  const openCreate = () => {
    setEditing(null)
    setName('')
    setType('bank')
    setOpening('')
    setInstitution('')
    setLastFour('')
    setColor('#0284c7')
    setCreditLimit('')
    setIncludeInNetWorth(true)
    setModalOpen(true)
  }

  const openEdit = (acc: FinancialAccount) => {
    setEditing(acc)
    setName(acc.name)
    setType(acc.type)
    setOpening(minorToInputString(acc.openingBalanceMinor))
    setInstitution(acc.institution ?? '')
    setLastFour(acc.lastFour ?? '')
    setColor(acc.color)
    setCreditLimit(acc.creditLimitMinor ? minorToInputString(acc.creditLimitMinor) : '')
    setIncludeInNetWorth(acc.includeInNetWorth)
    setModalOpen(true)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    await upsertAccount({
      id: editing?.id,
      name: name.trim(),
      type,
      currency: dataset.preferences.currency,
      openingBalanceMinor: parseAmountToMinor(opening),
      institution: institution || null,
      lastFour: lastFour || null,
      color,
      creditLimitMinor: type === 'credit_card' ? parseAmountToMinor(creditLimit) : null,
      includeInNetWorth,
      archived: editing?.archived ?? false,
    })
    toast.success(editing ? 'Account updated' : 'Account created')
    setModalOpen(false)
  }

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault()
    const amountMinor = parseAmountToMinor(txAmount)
    if (!txFrom || !txTo || txFrom === txTo || amountMinor <= 0) {
      toast.error('Select two different accounts and a valid amount')
      return
    }
    await createTransaction({
      type: 'transfer',
      amountMinor,
      feeMinor: parseAmountToMinor(txFee),
      accountId: txFrom,
      toAccountId: txTo,
      dateKey: todayKey,
      payee: 'Internal Transfer',
      notes: 'Transfer (excluded from income/expense totals)',
    })
    toast.success('Transfer recorded')
    setTransferOpen(false)
    setTxAmount('')
    setTxFee('')
  }

  const active = dataset.accounts.filter((a) => !a.archived)
  const archived = dataset.accounts.filter((a) => a.archived)

  return (
    <div className="animate-fade-in space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">{t.accounts.title}</h1>
          <p className="text-xs text-slate-500">
            Balances automatically update from your saved transactions.
          </p>
        </div>
        <div className="flex gap-2">
          {active.length >= 2 && (
            <Button
              variant="outline"
              onClick={() => {
                setTxFrom(active[0]?.id ?? '')
                setTxTo(active[1]?.id ?? '')
                setTransferOpen(true)
              }}
            >
              <ArrowLeftRight className="h-4 w-4" /> {t.accounts.moveMoney}
            </Button>
          )}
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" /> Add Account
          </Button>
        </div>
      </div>

      {active.length === 0 ? (
        <EmptyState
          icon={<Wallet className="h-6 w-6" />}
          title="No accounts yet"
          description="Add your Cash, Bank, bKash, Nagad, Rocket, or Credit Card accounts — or explore with realistic demo data."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={openCreate}>Add First Account</Button>
              <Button variant="outline" onClick={() => void loadSampleData()}>
                Try Demo Data
              </Button>
            </div>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {active.map((acc) => {
            const bal = accountBalances.get(acc.id) ?? 0
            const meta = ACCOUNT_TYPE_META[acc.type]
            return (
              <Card key={acc.id}>
                <CardContent className="pt-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-xs font-bold text-white"
                        style={{ backgroundColor: acc.color }}
                      >
                        {acc.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-slate-100">{acc.name}</p>
                        <p className="text-[11px] text-slate-500">
                          {meta.label}
                          {acc.lastFour ? ` •••• ${acc.lastFour}` : ''}
                        </p>
                      </div>
                    </div>
                    <Badge variant={meta.isLiability ? 'warning' : 'neutral'}>
                      {meta.isLiability ? t.accounts.youOwe : t.accounts.yourMoney}
                    </Badge>
                  </div>

                  <p className={`mt-4 text-2xl font-bold tabular-nums ${bal < 0 ? 'text-rose-600' : ''}`}>
                    {fmt(bal)}
                  </p>
                  {acc.creditLimitMinor ? (
                    <p className="mt-1 text-[11px] text-slate-500">
                      Limit: {fmt(acc.creditLimitMinor)}
                    </p>
                  ) : (
                    <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-500">
                      {t.accounts.startingBalance}: {fmt(acc.openingBalanceMinor)}
                      <HelpTip text={t.help.startingBalance} />
                    </p>
                  )}

                  <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3 dark:border-slate-800">
                    <div className="inline-flex items-center gap-0.5">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setReconcileTarget(acc)
                          setReconcileAmount(minorToInputString(bal))
                        }}
                      >
                        <Scale className="h-3.5 w-3.5" /> {t.accounts.fixBalance}
                      </Button>
                      <HelpTip text={t.help.fixBalance} />
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => openEdit(acc)}>
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => void upsertAccount({ ...acc, archived: true })}
                    >
                      <Archive className="h-3.5 w-3.5" /> Archive
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Delete ${acc.name}`}
                      onClick={() => setDeleteTarget(acc)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {archived.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-semibold text-slate-500">Archived Accounts</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {archived.map((acc) => (
              <Card key={acc.id} className="opacity-70">
                <CardContent className="flex items-center justify-between pt-4 pb-4">
                  <div>
                    <p className="text-sm font-medium">{acc.name}</p>
                    <p className="text-xs text-slate-500">{fmt(accountBalances.get(acc.id) ?? 0)}</p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void upsertAccount({ ...acc, archived: false })}
                  >
                    Restore
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Create/Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Account' : 'Create Account'}
      >
        <form onSubmit={handleSave} className="space-y-3.5">
          <div>
            <Label htmlFor="acc-name">Account Name</Label>
            <Input id="acc-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. BRAC Bank, bKash" required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="acc-type">Type</Label>
              <Select
                id="acc-type"
                value={type}
                onChange={(e) => {
                  const next = e.target.value as AccountType
                  setType(next)
                  setColor(ACCOUNT_TYPE_META[next].color)
                }}
              >
                {Object.entries(ACCOUNT_TYPE_META).map(([k, m]) => (
                  <option key={k} value={k}>
                    {m.label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="acc-opening" className="flex items-center gap-1">
                {t.accounts.startingBalance}
                <HelpTip text={t.help.startingBalance} />
              </Label>
              <Input
                id="acc-opening"
                inputMode="decimal"
                placeholder="0 (negative for owed)"
                value={opening}
                onChange={(e) => setOpening(e.target.value)}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="acc-inst">Institution (optional)</Label>
              <Input id="acc-inst" value={institution} onChange={(e) => setInstitution(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="acc-last4">Last 4 digits (optional)</Label>
              <Input id="acc-last4" maxLength={4} value={lastFour} onChange={(e) => setLastFour(e.target.value)} />
            </div>
          </div>
          {type === 'credit_card' && (
            <div>
              <Label htmlFor="acc-limit">Credit Limit</Label>
              <Input id="acc-limit" inputMode="decimal" value={creditLimit} onChange={(e) => setCreditLimit(e.target.value)} />
            </div>
          )}
          <div className="flex items-center justify-between">
            <label className="flex cursor-pointer items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={includeInNetWorth}
                onChange={(e) => setIncludeInNetWorth(e.target.checked)}
              />
              Include in net worth calculation
            </label>
            <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-8 w-10 cursor-pointer rounded" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">{editing ? 'Save' : 'Create'}</Button>
          </div>
        </form>
      </Modal>

      {/* Transfer Modal */}
      <Modal
        open={transferOpen}
        onClose={() => setTransferOpen(false)}
        title={t.accounts.moveMoney}
        description={t.help.moveMoney}
      >
        <form onSubmit={handleTransfer} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>From</Label>
              <Select value={txFrom} onChange={(e) => setTxFrom(e.target.value)}>
                {active.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </Select>
            </div>
            <div>
              <Label>To</Label>
              <Select value={txTo} onChange={(e) => setTxTo(e.target.value)}>
                {active.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Amount</Label>
              <Input inputMode="decimal" value={txAmount} onChange={(e) => setTxAmount(e.target.value)} required />
            </div>
            <div>
              <Label>Transfer Fee (optional)</Label>
              <Input inputMode="decimal" value={txFee} onChange={(e) => setTxFee(e.target.value)} placeholder="0" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setTransferOpen(false)}>Cancel</Button>
            <Button type="submit">Transfer</Button>
          </div>
        </form>
      </Modal>

      {/* Reconcile Modal */}
      <Modal
        open={Boolean(reconcileTarget)}
        onClose={() => setReconcileTarget(null)}
        title={`Reconcile ${reconcileTarget?.name ?? ''}`}
        description="Posts a balanced adjustment entry so your ledger matches your real-world statement."
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            if (!reconcileTarget) return
            await reconcileAccount(reconcileTarget.id, parseAmountToMinor(reconcileAmount))
            setReconcileTarget(null)
          }}
          className="space-y-3.5"
        >
          <div>
            <Label>Actual Real-World Balance</Label>
            <Input
              inputMode="decimal"
              value={reconcileAmount}
              onChange={(e) => setReconcileAmount(e.target.value)}
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setReconcileTarget(null)}>Cancel</Button>
            <Button type="submit">Apply Adjustment</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) void deleteAccount(deleteTarget.id)
        }}
        title="Delete Account"
        message={`Delete "${deleteTarget?.name}"? Existing transactions referencing it may become orphaned. Consider archiving instead.`}
        confirmLabel="Delete"
        danger
      />
    </div>
  )
}
