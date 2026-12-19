import {
  CalendarOff,
  Check,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Repeat,
  Trash2,
  X,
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
  Select,
} from '../components/ui'
import { formatMoney, minorToInputString, parseAmountToMinor } from '../lib/money'
import { countWorkingDaysInMonth } from '../lib/recurrence'
import { getMonthKey } from '../lib/utils'
import { useMoneyFlow } from '../store/MoneyFlowContext'
import type {
  ExceptionKind,
  RecurrenceFrequency,
  RecurrenceKind,
  RecurrenceMode,
  RecurringRule,
} from '../types/domain'

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export function RecurringPage() {
  const {
    dataset,
    t,
    todayKey,
    upsertRecurringRule,
    deleteRecurringRule,
    confirmOccurrence,
    skipOccurrence,
    addCalendarException,
    deleteCalendarException,
    runCatchUpNow,
  } = useMoneyFlow()

  const activeAccounts = dataset.accounts.filter((a) => !a.archived)
  const monthKey = getMonthKey(todayKey)
  const workingDaysThisMonth = useMemo(
    () =>
      countWorkingDaysInMonth(
        monthKey,
        dataset.preferences.workingDays,
        dataset.calendarExceptions,
      ),
    [monthKey, dataset.preferences.workingDays, dataset.calendarExceptions],
  )

  const [ruleModalOpen, setRuleModalOpen] = useState(false)
  const [editing, setEditing] = useState<RecurringRule | null>(null)
  const [excModalOpen, setExcModalOpen] = useState(false)

  // Rule form state
  const [title, setTitle] = useState('')
  const [type, setType] = useState<'income' | 'expense' | 'transfer'>('expense')
  const [kind, setKind] = useState<RecurrenceKind>('office_transport')
  const [amount, setAmount] = useState('')
  const [accountId, setAccountId] = useState('')
  const [categoryId, setCategoryId] = useState('cat_office_transport')
  const [frequency, setFrequency] = useState<RecurrenceFrequency>('working_days')
  const [dayOfMonth, setDayOfMonth] = useState('1')
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>(dataset.preferences.workingDays)
  const [mode, setMode] = useState<RecurrenceMode>('pending')
  const [startDate, setStartDate] = useState(todayKey)
  const [endDate, setEndDate] = useState('')

  // Exception form state
  const [excDate, setExcDate] = useState(todayKey)
  const [excKind, setExcKind] = useState<ExceptionKind>('holiday')
  const [excRuleId, setExcRuleId] = useState('')
  const [excOverride, setExcOverride] = useState('')
  const [excReason, setExcReason] = useState('')

  const fmt = (minor: number) =>
    formatMoney(minor, {
      currency: dataset.preferences.currency,
      locale: dataset.preferences.language,
      hide: dataset.preferences.hideBalances,
    })

  const openCreate = () => {
    setEditing(null)
    setTitle('')
    setType('expense')
    setKind('office_transport')
    setAmount('')
    setAccountId(activeAccounts[0]?.id ?? '')
    setCategoryId('cat_office_transport')
    setFrequency('working_days')
    setDayOfMonth('1')
    setDaysOfWeek(dataset.preferences.workingDays)
    setMode('pending')
    setStartDate(todayKey)
    setEndDate('')
    setRuleModalOpen(true)
  }

  const openEdit = (r: RecurringRule) => {
    setEditing(r)
    setTitle(r.title)
    setType(r.type)
    setKind(r.kind)
    setAmount(minorToInputString(r.amountMinor))
    setAccountId(r.accountId)
    setCategoryId(r.categoryId ?? 'cat_other_expense')
    setFrequency(r.frequency)
    setDayOfMonth(String(r.dayOfMonth ?? 1))
    setDaysOfWeek(r.daysOfWeek ?? dataset.preferences.workingDays)
    setMode(r.mode)
    setStartDate(r.startDate)
    setEndDate(r.endDate ?? '')
    setRuleModalOpen(true)
  }

  const handleSaveRule = async (e: React.FormEvent) => {
    e.preventDefault()
    const amountMinor = parseAmountToMinor(amount)
    if (!title.trim() || !accountId || amountMinor <= 0) {
      toast.error('Enter a title, account, and positive amount')
      return
    }
    await upsertRecurringRule({
      id: editing?.id,
      title: title.trim(),
      type,
      amountMinor,
      accountId,
      categoryId,
      frequency,
      dayOfMonth: frequency === 'monthly' ? Math.max(1, Math.min(31, Number(dayOfMonth) || 1)) : null,
      daysOfWeek: frequency === 'working_days' || frequency === 'weekly' ? daysOfWeek : null,
      interval: 1,
      mode,
      kind,
      startDate,
      endDate: endDate || null,
      status: editing?.status ?? 'active',
    })
    toast.success(editing ? 'Recurring rule updated' : 'Recurring rule created')
    setRuleModalOpen(false)
  }

  const handleSaveException = async (e: React.FormEvent) => {
    e.preventDefault()
    await addCalendarException({
      exceptionDate: excDate,
      ruleId: excRuleId || null,
      kind: excKind,
      overrideAmountMinor: excKind === 'override' ? parseAmountToMinor(excOverride) : null,
      reason: excReason || null,
    })
    toast.success('Calendar exception added')
    setExcModalOpen(false)
    setExcReason('')
    setExcOverride('')
  }

  const pendingOccs = dataset.recurringOccurrences
    .filter((o) => o.status === 'pending')
    .sort((a, b) => a.occurrenceDate.localeCompare(b.occurrenceDate))
  const ruleMap = new Map(dataset.recurringRules.map((r) => [r.id, r]))

  return (
    <div className="animate-fade-in space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
            Recurring Income & Office Expenses
          </h1>
          <p className="text-xs text-slate-500">
            Actual working days in {monthKey}: <strong>{workingDaysThisMonth}</strong> (accounting
            for holidays & leave).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={async () => {
              const count = await runCatchUpNow()
              toast.success(
                count > 0
                  ? `Catch-up generated ${count} new occurrence(s)`
                  : 'All recurring rules are already up to date',
              )
            }}
          >
            <RefreshCw className="h-3.5 w-3.5" /> {t.recurring.checkMissed}
          </Button>
          <HelpTip text={t.help.checkMissed} className="self-center" />
          <Button variant="outline" size="sm" onClick={() => setExcModalOpen(true)}>
            <CalendarOff className="h-3.5 w-3.5" /> Add Holiday / Leave
          </Button>
          <Button size="sm" onClick={openCreate}>
            <Plus className="h-3.5 w-3.5" /> Add Rule
          </Button>
        </div>
      </div>

      {/* Pending Queue */}
      {pendingOccs.length > 0 && (
        <Card className="border-amber-200 dark:border-amber-900/60">
          <CardHeader>
            <CardTitle>Pending Confirmations ({pendingOccs.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {pendingOccs.map((occ) => {
              const rule = ruleMap.get(occ.ruleId)
              if (!rule) return null
              return (
                <div
                  key={occ.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/40"
                >
                  <div>
                    <span className="font-semibold">{rule.title}</span>
                    <span className="ml-2 text-slate-500">{occ.occurrenceDate}</span>
                    <Badge variant={rule.type === 'income' ? 'success' : 'neutral'} className="ml-2">
                      {rule.type}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold tabular-nums">{fmt(occ.amountMinor)}</span>
                    <Button size="sm" className="h-7 px-2" onClick={() => void confirmOccurrence(occ.id)}>
                      <Check className="h-3.5 w-3.5" /> Confirm
                    </Button>
                    <Button variant="ghost" size="sm" className="h-7 px-2" onClick={() => void skipOccurrence(occ.id)}>
                      <X className="h-3.5 w-3.5" /> Skip
                    </Button>
                  </div>
                </div>
              )
            })}
          </CardContent>
        </Card>
      )}

      {/* Rules List */}
      {dataset.recurringRules.length === 0 ? (
        <EmptyState
          icon={<Repeat className="h-6 w-6" />}
          title="No recurring rules yet"
          description="Set up your monthly salary, Mon–Fri office transport & lunch, rent, utilities, and subscriptions."
          action={<Button onClick={openCreate}>Create First Rule</Button>}
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {dataset.recurringRules.map((rule) => (
            <Card key={rule.id} className={rule.status !== 'active' ? 'opacity-65' : ''}>
              <CardContent className="pt-4 pb-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">{rule.title}</p>
                    <p className="text-[11px] capitalize text-slate-500">
                      {rule.frequency.replace('_', ' ')}
                      {rule.frequency === 'monthly' && rule.dayOfMonth ? ` (Day ${rule.dayOfMonth})` : ''}
                      {' · '}
                      {rule.kind.replace('_', ' ')}
                    </p>
                  </div>
                  <p
                    className={`font-bold tabular-nums ${
                      rule.type === 'income' ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  >
                    {rule.type === 'income' ? '+' : '-'}
                    {fmt(rule.amountMinor)}
                  </p>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant={rule.mode === 'auto' ? 'teal' : rule.mode === 'pending' ? 'warning' : 'info'}>
                      Mode: {rule.mode}
                    </Badge>
                    <Badge variant={rule.status === 'active' ? 'success' : 'neutral'}>
                      {rule.status}
                    </Badge>
                  </div>
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      title={rule.status === 'active' ? 'Pause' : 'Resume'}
                      onClick={() =>
                        void upsertRecurringRule({
                          ...rule,
                          status: rule.status === 'active' ? 'paused' : 'active',
                        })
                      }
                    >
                      {rule.status === 'active' ? (
                        <Pause className="h-3.5 w-3.5" />
                      ) : (
                        <Play className="h-3.5 w-3.5" />
                      )}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      aria-label={`Edit ${rule.title}`}
                      onClick={() => openEdit(rule)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      aria-label={`Delete ${rule.title}`}
                      onClick={() => void deleteRecurringRule(rule.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Calendar Exceptions */}
      <Card>
        <CardHeader>
          <CardTitle>Holidays, Leave, WFH & Overrides ({dataset.calendarExceptions.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {dataset.calendarExceptions.length === 0 ? (
            <p className="text-xs text-slate-400">
              No exceptions added. Add holidays, sick leave, WFH days, or one-time amount overrides to skip or adjust office expenses accurately.
            </p>
          ) : (
            <div className="space-y-2">
              {dataset.calendarExceptions
                .sort((a, b) => b.exceptionDate.localeCompare(a.exceptionDate))
                .map((ex) => (
                  <div
                    key={ex.id}
                    className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/40"
                  >
                    <div>
                      <span className="font-semibold">{ex.exceptionDate}</span>
                      <Badge variant="info" className="ml-2 capitalize">
                        {ex.kind.replace('_', ' ')}
                      </Badge>
                      {ex.overrideAmountMinor !== null && ex.overrideAmountMinor !== undefined && (
                        <span className="ml-2 font-medium tabular-nums">
                          → {fmt(ex.overrideAmountMinor)}
                        </span>
                      )}
                      {ex.reason && <span className="ml-2 text-slate-500">{ex.reason}</span>}
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => void deleteCalendarException(ex.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                    </Button>
                  </div>
                ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Rule Modal */}
      <Modal
        open={ruleModalOpen}
        onClose={() => setRuleModalOpen(false)}
        title={editing ? 'Edit Recurring Rule' : 'New Recurring Rule'}
      >
        <form onSubmit={handleSaveRule} className="space-y-3.5">
          <div>
            <Label>Title</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Office Commute, Salary, Rent" required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Type</Label>
              <Select value={type} onChange={(e) => setType(e.target.value as typeof type)}>
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </Select>
            </div>
            <div>
              <Label>Kind</Label>
              <Select value={kind} onChange={(e) => setKind(e.target.value as RecurrenceKind)}>
                <option value="salary">Salary</option>
                <option value="office_transport">Office Transport</option>
                <option value="office_food">Office Food</option>
                <option value="rent">Rent</option>
                <option value="utility">Utility</option>
                <option value="subscription">Subscription</option>
                <option value="bill">Bill</option>
                <option value="other">Other</option>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Amount</Label>
              <Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} required />
            </div>
            <div>
              <Label>Account</Label>
              <Select value={accountId} onChange={(e) => setAccountId(e.target.value)} required>
                {activeAccounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Frequency</Label>
              <Select value={frequency} onChange={(e) => setFrequency(e.target.value as RecurrenceFrequency)}>
                <option value="working_days">Working Days (Office)</option>
                <option value="monthly">Monthly</option>
                <option value="weekly">Weekly</option>
                <option value="daily">Daily</option>
                <option value="yearly">Yearly</option>
              </Select>
            </div>
            <div>
              <Label className="flex items-center gap-1">
                How to save
                <HelpTip text={t.help.recurringMode} />
              </Label>
              <Select value={mode} onChange={(e) => setMode(e.target.value as RecurrenceMode)}>
                <option value="auto">{t.recurring.auto}</option>
                <option value="pending">{t.recurring.pending}</option>
                <option value="forecast">{t.recurring.forecast}</option>
              </Select>
            </div>
          </div>
          {frequency === 'monthly' && (
            <div>
              <Label>Day of Month (1–31)</Label>
              <Input type="number" min={1} max={31} value={dayOfMonth} onChange={(e) => setDayOfMonth(e.target.value)} />
            </div>
          )}
          {(frequency === 'working_days' || frequency === 'weekly') && (
            <div>
              <Label>Active Days</Label>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {DAY_NAMES.map((dn, idx) => (
                  <button
                    key={dn}
                    type="button"
                    onClick={() =>
                      setDaysOfWeek((prev) =>
                        prev.includes(idx) ? prev.filter((d) => d !== idx) : [...prev, idx].sort(),
                      )
                    }
                    className={`cursor-pointer rounded border px-2.5 py-1 text-xs ${
                      daysOfWeek.includes(idx)
                        ? 'border-teal-600 bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                        : 'border-slate-200 text-slate-500 dark:border-slate-700'
                    }`}
                  >
                    {dn}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Category</Label>
              <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                {dataset.categories.filter((c) => !c.archived).map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Start Date</Label>
              <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>
          </div>
          <div>
            <Label>End Date (optional)</Label>
            <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setRuleModalOpen(false)}>Cancel</Button>
            <Button type="submit">{editing ? 'Save' : 'Create Rule'}</Button>
          </div>
        </form>
      </Modal>

      {/* Exception Modal */}
      <Modal open={excModalOpen} onClose={() => setExcModalOpen(false)} title="Add Holiday / Leave / Override">
        <form onSubmit={handleSaveException} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Date</Label>
              <Input type="date" value={excDate} onChange={(e) => setExcDate(e.target.value)} required />
            </div>
            <div>
              <Label>Type</Label>
              <Select value={excKind} onChange={(e) => setExcKind(e.target.value as ExceptionKind)}>
                <option value="holiday">Holiday (skip office)</option>
                <option value="vacation">Vacation</option>
                <option value="sick_leave">Sick Leave</option>
                <option value="wfh">Work From Home</option>
                <option value="skip">Skip specific rule</option>
                <option value="override">Amount Override</option>
              </Select>
            </div>
          </div>
          <div>
            <Label>Applies To</Label>
            <Select value={excRuleId} onChange={(e) => setExcRuleId(e.target.value)}>
              <option value="">All Office / Working-Day Rules</option>
              {dataset.recurringRules.map((r) => (
                <option key={r.id} value={r.id}>{r.title}</option>
              ))}
            </Select>
          </div>
          {excKind === 'override' && (
            <div>
              <Label>Override Amount</Label>
              <Input inputMode="decimal" value={excOverride} onChange={(e) => setExcOverride(e.target.value)} required />
            </div>
          )}
          <div>
            <Label>Reason (optional)</Label>
            <Input value={excReason} onChange={(e) => setExcReason(e.target.value)} placeholder="e.g. Eid holiday, WFH" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setExcModalOpen(false)}>Cancel</Button>
            <Button type="submit">Save Exception</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
