import {
  HandCoins,
  Plus,
  Trash2,
  UserPlus,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  HelpTip,
  Input,
  Label,
  Modal,
  ProgressBar,
  Select,
  Textarea,
} from '../components/ui'
import { computeLoanBalance } from '../lib/ledger'
import { formatMoney, parseAmountToMinor } from '../lib/money'
import { useMoneyFlow } from '../store/MoneyFlowContext'
import type { Loan, LoanDirection } from '../types/domain'

export function LoansPage() {
  const {
    dataset,
    t,
    todayKey,
    netWorth,
    upsertContact,
    createLoan,
    recordLoanRepayment,
    updateLoanStatus,
    deleteLoan,
  } = useMoneyFlow()

  const [tab, setTab] = useState<'all' | 'lent' | 'borrowed' | 'contacts'>('all')
  const [loanModalOpen, setLoanModalOpen] = useState(false)
  const [contactModalOpen, setContactModalOpen] = useState(false)
  const [repayLoan, setRepayLoan] = useState<Loan | null>(null)
  const [writeOffLoan, setWriteOffLoan] = useState<Loan | null>(null)

  // Contact form
  const [contactName, setContactName] = useState('')
  const [contactPhone, setContactPhone] = useState('')
  const [contactRel, setContactRel] = useState('')

  // Loan form
  const [direction, setDirection] = useState<LoanDirection>('lent')
  const [contactId, setContactId] = useState('')
  const [title, setTitle] = useState('')
  const [principal, setPrincipal] = useState('')
  const [interestPct, setInterestPct] = useState('')
  const [installments, setInstallments] = useState('')
  const [accountId, setAccountId] = useState('')
  const [startDate, setStartDate] = useState(todayKey)
  const [dueDate, setDueDate] = useState('')
  const [recordInAccount, setRecordInAccount] = useState(true)
  const [notes, setNotes] = useState('')

  // Repayment form
  const [repayPrincipal, setRepayPrincipal] = useState('')
  const [repayInterest, setRepayInterest] = useState('')
  const [repayFee, setRepayFee] = useState('')
  const [repayAccountId, setRepayAccountId] = useState('')
  const [repayDate, setRepayDate] = useState(todayKey)
  const [repayNotes, setRepayNotes] = useState('')

  // Write-off form
  const [writeOffAmount, setWriteOffAmount] = useState('')

  const fmt = (minor: number) =>
    formatMoney(minor, {
      currency: dataset.preferences.currency,
      locale: dataset.preferences.language,
      hide: dataset.preferences.hideBalances,
    })

  const contactMap = useMemo(
    () => new Map(dataset.contacts.map((c) => [c.id, c])),
    [dataset.contacts],
  )
  const activeAccounts = dataset.accounts.filter((a) => !a.archived)

  const filteredLoans = dataset.loans.filter((l) =>
    tab === 'all' ? true : l.direction === tab,
  )

  const handleSaveContact = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!contactName.trim()) return
    const created = await upsertContact({
      name: contactName.trim(),
      phone: contactPhone || null,
      relationship: contactRel || null,
    })
    setContactId(created.id)
    setContactName('')
    setContactPhone('')
    setContactRel('')
    setContactModalOpen(false)
    toast.success('Contact added')
  }

  const handleSaveLoan = async (e: React.FormEvent) => {
    e.preventDefault()
    const principalMinor = parseAmountToMinor(principal)
    if (!contactId || !title.trim() || principalMinor <= 0) {
      toast.error('Please select a contact, title, and valid principal')
      return
    }
    await createLoan(
      {
        contactId,
        direction,
        title: title.trim(),
        principalMinor,
        interestRatePct: Math.round((Number.parseFloat(interestPct) || 0) * 100),
        installmentCount: installments ? Number.parseInt(installments, 10) : null,
        accountId: accountId || null,
        startDate,
        dueDate: dueDate || null,
        notes: notes || null,
      },
      recordInAccount,
    )
    toast.success('Loan recorded (principal excluded from income/expense)')
    setLoanModalOpen(false)
    setTitle('')
    setPrincipal('')
    setNotes('')
  }

  const handleRepay = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!repayLoan) return
    const principalMinor = parseAmountToMinor(repayPrincipal)
    if (principalMinor <= 0) {
      toast.error('Repayment principal must be greater than zero')
      return
    }
    await recordLoanRepayment({
      loanId: repayLoan.id,
      principalMinor,
      interestMinor: parseAmountToMinor(repayInterest),
      feeMinor: parseAmountToMinor(repayFee),
      accountId: repayAccountId || null,
      paidAt: repayDate,
      notes: repayNotes || null,
    })
    toast.success('Repayment recorded')
    setRepayLoan(null)
    setRepayPrincipal('')
    setRepayInterest('')
    setRepayFee('')
    setRepayNotes('')
  }

  return (
    <div className="animate-fade-in space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">{t.loans.title}</h1>
          <p className="text-xs text-slate-500">{t.loans.subtitle}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setContactModalOpen(true)}>
            <UserPlus className="h-3.5 w-3.5" /> {t.loans.addContact}
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setContactId(dataset.contacts[0]?.id ?? '')
              setAccountId(activeAccounts[0]?.id ?? '')
              setLoanModalOpen(true)
            }}
          >
            <Plus className="h-3.5 w-3.5" /> {t.loans.addLoan}
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="pt-4 pb-4">
            <p className="flex items-center gap-1 text-xs text-slate-500">
              {t.loans.toReceive}
              <HelpTip text={t.help.toReceive} />
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {fmt(netWorth.lentOutstandingMinor)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <p className="flex items-center gap-1 text-xs text-slate-500">
              {t.loans.toRepay}
              <HelpTip text={t.help.toRepay} />
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-rose-600 dark:text-rose-400">
              {fmt(netWorth.borrowedOutstandingMinor)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <p className="flex items-center gap-1 text-xs text-slate-500">
              {t.loans.netPosition}
              <HelpTip text={t.help.netLoan} />
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums">
              {fmt(netWorth.lentOutstandingMinor - netWorth.borrowedOutstandingMinor)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {(['all', 'lent', 'borrowed', 'contacts'] as const).map((tabKey) => (
          <button
            key={tabKey}
            type="button"
            onClick={() => setTab(tabKey)}
            className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              tab === tabKey
                ? 'bg-teal-700 text-white dark:bg-teal-600'
                : 'bg-white text-slate-600 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-400 dark:ring-slate-800'
            }`}
          >
            {tabKey === 'lent'
              ? t.loans.lent
              : tabKey === 'borrowed'
                ? t.loans.borrowed
                : tabKey === 'contacts'
                  ? t.loans.contacts
                  : t.loans.all}
          </button>
        ))}
      </div>

      {tab === 'contacts' ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {dataset.contacts.length === 0 ? (
            <div className="sm:col-span-2 lg:col-span-3">
              <EmptyState
                icon={<UserPlus className="h-6 w-6" />}
                title="No contacts yet"
                description="Add people you lend money to or borrow from."
                action={<Button onClick={() => setContactModalOpen(true)}>Add Contact</Button>}
              />
            </div>
          ) : (
            dataset.contacts.map((c) => {
              const personLoans = dataset.loans.filter((l) => l.contactId === c.id)
              const lent = personLoans
                .filter((l) => l.direction === 'lent')
                .reduce((s, l) => s + computeLoanBalance(l, dataset.loanRepayments).outstandingMinor, 0)
              const borrowed = personLoans
                .filter((l) => l.direction === 'borrowed')
                .reduce((s, l) => s + computeLoanBalance(l, dataset.loanRepayments).outstandingMinor, 0)
              return (
                <Card key={c.id}>
                  <CardContent className="pt-4 pb-4">
                    <p className="font-semibold">{c.name}</p>
                    <p className="text-[11px] text-slate-500">
                      {c.relationship ?? 'Contact'}{c.phone ? ` · ${c.phone}` : ''}
                    </p>
                    <div className="mt-3 flex justify-between text-xs">
                      <span className="text-emerald-600">Owes you: {fmt(lent)}</span>
                      <span className="text-rose-600">You owe: {fmt(borrowed)}</span>
                    </div>
                  </CardContent>
                </Card>
              )
            })
          )}
        </div>
      ) : filteredLoans.length === 0 ? (
        <EmptyState
          icon={<HandCoins className="h-6 w-6" />}
          title="No loans recorded"
          description="Track money lent to friends/family and money you've borrowed, with partial repayments and due dates."
          action={<Button onClick={() => setLoanModalOpen(true)}>Record First Loan</Button>}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredLoans.map((loan) => {
            const contact = contactMap.get(loan.contactId)
            const bal = computeLoanBalance(loan, dataset.loanRepayments)
            const isOverdue =
              loan.dueDate &&
              loan.dueDate < todayKey &&
              bal.outstandingMinor > 0 &&
              loan.status !== 'settled' &&
              loan.status !== 'cancelled'
            const reps = dataset.loanRepayments.filter((r) => r.loanId === loan.id)

            return (
              <Card key={loan.id}>
                <CardHeader className="pb-2">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      {loan.title}
                      <Badge variant={loan.direction === 'lent' ? 'success' : 'danger'}>
                        {loan.direction === 'lent' ? 'Lent' : 'Borrowed'}
                      </Badge>
                      {isOverdue && <Badge variant="warning">Overdue</Badge>}
                    </CardTitle>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {contact?.name ?? 'Unknown'} · Started {loan.startDate}
                      {loan.dueDate ? ` · Due ${loan.dueDate}` : ''}
                    </p>
                  </div>
                  <Badge variant="neutral" className="capitalize">
                    {loan.status.replace('_', ' ')}
                  </Badge>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-baseline justify-between text-xs">
                    <span className="text-slate-500">
                      Outstanding: <strong className="text-base text-slate-900 tabular-nums dark:text-slate-100">{fmt(bal.outstandingMinor)}</strong>
                    </span>
                    <span className="text-slate-500">of {fmt(loan.principalMinor)}</span>
                  </div>
                  <ProgressBar
                    value={bal.progressPct}
                    colorClass={loan.direction === 'lent' ? 'bg-emerald-600' : 'bg-sky-600'}
                  />

                  {loan.writtenOffMinor > 0 && (
                    <p className="text-[11px] text-amber-600">
                      Written off: {fmt(loan.writtenOffMinor)}
                    </p>
                  )}

                  {reps.length > 0 && (
                    <div className="rounded-lg bg-slate-50 p-2 text-[11px] dark:bg-slate-800/40">
                      <p className="mb-1 font-medium text-slate-500">
                        Repayment History ({reps.length})
                      </p>
                      {reps.slice(-3).map((r) => (
                        <div key={r.id} className="flex justify-between">
                          <span>{r.paidAt}</span>
                          <span className="tabular-nums font-medium">
                            {fmt(r.principalMinor)}
                            {r.interestMinor > 0 ? ` (+${fmt(r.interestMinor)} int.)` : ''}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {bal.outstandingMinor > 0 && (
                      <>
                        <Button
                          size="sm"
                          onClick={() => {
                            setRepayLoan(loan)
                            setRepayAccountId(loan.accountId ?? activeAccounts[0]?.id ?? '')
                            setRepayDate(todayKey)
                          }}
                        >
                          {t.loans.recordRepay}
                        </Button>
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setWriteOffLoan(loan)
                              setWriteOffAmount(String(bal.outstandingMinor / 100))
                            }}
                          >
                            {t.loans.forgiveRest}
                          </Button>
                          <HelpTip text={t.help.forgiveLoan} />
                        </div>
                      </>
                    )}
                    {loan.status !== 'cancelled' && bal.outstandingMinor > 0 && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => void updateLoanStatus(loan.id, 'cancelled')}
                      >
                        Cancel
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="ml-auto h-8 w-8"
                      onClick={() => void deleteLoan(loan.id)}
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

      {/* Add Contact Modal */}
      <Modal open={contactModalOpen} onClose={() => setContactModalOpen(false)} title="Add Contact">
        <form onSubmit={handleSaveContact} className="space-y-3">
          <div>
            <Label>Full Name</Label>
            <Input value={contactName} onChange={(e) => setContactName(e.target.value)} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Phone (optional)</Label>
              <Input value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} />
            </div>
            <div>
              <Label>Relationship (optional)</Label>
              <Input value={contactRel} onChange={(e) => setContactRel(e.target.value)} placeholder="Friend, Colleague..." />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setContactModalOpen(false)}>Cancel</Button>
            <Button type="submit">Add Contact</Button>
          </div>
        </form>
      </Modal>

      {/* Add Loan Modal */}
      <Modal open={loanModalOpen} onClose={() => setLoanModalOpen(false)} title={t.loans.addLoan}>
        <form onSubmit={handleSaveLoan} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>{t.loans.direction}</Label>
              <Select value={direction} onChange={(e) => setDirection(e.target.value as LoanDirection)}>
                <option value="lent">{t.loans.gaveOption}</option>
                <option value="borrowed">{t.loans.tookOption}</option>
              </Select>
            </div>
            <div>
              <Label>{t.loans.person}</Label>
              <Select value={contactId} onChange={(e) => setContactId(e.target.value)} required>
                <option value="">Select...</option>
                {dataset.contacts.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </Select>
            </div>
          </div>
          <div>
            <Label>{t.loans.purpose}</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Paid for my lunch, bike repair" required />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label className="flex items-center gap-1">
                {t.loans.amount}
                <HelpTip text={t.help.loanAmount} />
              </Label>
              <Input inputMode="decimal" value={principal} onChange={(e) => setPrincipal(e.target.value)} required />
            </div>
            <div>
              <Label className="flex items-center gap-1">
                {t.loans.interestPct}
                <HelpTip text={t.help.interest} />
              </Label>
              <Input inputMode="decimal" placeholder="0" value={interestPct} onChange={(e) => setInterestPct(e.target.value)} />
            </div>
            <div>
              <Label>{t.loans.installments}</Label>
              <Input type="number" min={1} placeholder="opt" value={installments} onChange={(e) => setInstallments(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Start Date</Label>
              <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>
            <div>
              <Label>Due Date (optional)</Label>
              <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </div>
          </div>
          <div>
            <Label>{t.loans.wallet}</Label>
            <Select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
              {activeAccounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </Select>
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={recordInAccount}
              onChange={(e) => setRecordInAccount(e.target.checked)}
            />
            <span>{t.loans.updateWallet}</span>
            <HelpTip text={t.help.updateWallet} />
          </label>
          <div>
            <Label>Notes</Label>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setLoanModalOpen(false)}>Cancel</Button>
            <Button type="submit">Save Loan</Button>
          </div>
        </form>
      </Modal>

      {/* Repayment Modal */}
      <Modal
        open={Boolean(repayLoan)}
        onClose={() => setRepayLoan(null)}
        title={`${t.loans.recordRepay}: ${repayLoan?.title ?? ''}`}
      >
        <form onSubmit={handleRepay} className="space-y-3">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label className="flex items-center gap-1">
                {t.loans.amount}
                <HelpTip text={t.help.loanAmount} />
              </Label>
              <Input inputMode="decimal" value={repayPrincipal} onChange={(e) => setRepayPrincipal(e.target.value)} required />
            </div>
            <div>
              <Label className="flex items-center gap-1">
                {t.loans.extraInterest}
                <HelpTip text={t.help.interest} />
              </Label>
              <Input inputMode="decimal" placeholder="0" value={repayInterest} onChange={(e) => setRepayInterest(e.target.value)} />
            </div>
            <div>
              <Label className="flex items-center gap-1">
                {t.loans.extraCharge}
                <HelpTip text={t.help.fee} />
              </Label>
              <Input inputMode="decimal" placeholder="0" value={repayFee} onChange={(e) => setRepayFee(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Account</Label>
              <Select value={repayAccountId} onChange={(e) => setRepayAccountId(e.target.value)}>
                {activeAccounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </Select>
            </div>
            <div>
              <Label>Date</Label>
              <Input type="date" value={repayDate} onChange={(e) => setRepayDate(e.target.value)} />
            </div>
          </div>
          <div>
            <Label>Notes</Label>
            <Input value={repayNotes} onChange={(e) => setRepayNotes(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setRepayLoan(null)}>Cancel</Button>
            <Button type="submit">Record Repayment</Button>
          </div>
        </form>
      </Modal>

      {/* Write-off Modal */}
      <Modal open={Boolean(writeOffLoan)} onClose={() => setWriteOffLoan(null)} title="Write Off Loan">
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            if (!writeOffLoan) return
            const addMinor = parseAmountToMinor(writeOffAmount)
            const totalWrittenOff = (writeOffLoan.writtenOffMinor || 0) + addMinor
            await updateLoanStatus(writeOffLoan.id, 'written_off', totalWrittenOff)
            toast.info('Loan balance written off separately from expenses')
            setWriteOffLoan(null)
          }}
          className="space-y-3"
        >
          <p className="text-xs text-slate-500">
            Write-offs are accounted separately from ordinary income/expense.
          </p>
          <div>
            <Label>Write-off Amount</Label>
            <Input inputMode="decimal" value={writeOffAmount} onChange={(e) => setWriteOffAmount(e.target.value)} required />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setWriteOffLoan(null)}>Cancel</Button>
            <Button variant="danger" type="submit">Confirm Write-off</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
