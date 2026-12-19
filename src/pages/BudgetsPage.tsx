import { Lightbulb, Pencil, Plus, Target, Trash2 } from 'lucide-react'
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
} from '../components/ui'
import { computeCategorySpending } from '../lib/ledger'
import { formatMoney, minorToInputString, parseAmountToMinor, percentOf } from '../lib/money'
import { getMonthKey, getPrevMonthKey, getWeekStartKey } from '../lib/utils'
import { useMoneyFlow } from '../store/MoneyFlowContext'
import type { Budget, BudgetPeriod } from '../types/domain'

export function BudgetsPage() {
  const { dataset, t, todayKey, upsertBudget, deleteBudget } = useMoneyFlow()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Budget | null>(null)
  const [name, setName] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [period, setPeriod] = useState<BudgetPeriod>('monthly')
  const [amount, setAmount] = useState('')
  const [rollover, setRollover] = useState(false)
  const [threshold, setThreshold] = useState('80')

  const monthKey = getMonthKey(todayKey)
  const prevMonthKey = getPrevMonthKey(monthKey)
  const weekStart = getWeekStartKey(todayKey, 1)

  const monthTxs = useMemo(
    () => dataset.transactions.filter((t) => !t.deletedAt && getMonthKey(t.dateKey) === monthKey),
    [dataset.transactions, monthKey],
  )
  const prevMonthTxs = useMemo(
    () => dataset.transactions.filter((t) => !t.deletedAt && getMonthKey(t.dateKey) === prevMonthKey),
    [dataset.transactions, prevMonthKey],
  )
  const weekTxs = useMemo(
    () => dataset.transactions.filter((t) => !t.deletedAt && t.dateKey >= weekStart && t.dateKey <= todayKey),
    [dataset.transactions, weekStart, todayKey],
  )

  const monthSpend = useMemo(() => computeCategorySpending(monthTxs), [monthTxs])
  const prevSpend = useMemo(() => computeCategorySpending(prevMonthTxs), [prevMonthTxs])
  const weekSpend = useMemo(() => computeCategorySpending(weekTxs), [weekTxs])

  const catMap = useMemo(() => new Map(dataset.categories.map((c) => [c.id, c])), [dataset.categories])

  // Essential vs Non-Essential breakdown
  const essentialStats = useMemo(() => {
    let essential = 0
    let nonEssential = 0
    for (const [catId, amt] of monthSpend.entries()) {
      if (catMap.get(catId)?.essential ?? true) essential += amt
      else nonEssential += amt
    }
    return { essential, nonEssential, total: essential + nonEssential }
  }, [monthSpend, catMap])

  const fmt = (minor: number) =>
    formatMoney(minor, {
      currency: dataset.preferences.currency,
      locale: dataset.preferences.language,
      hide: dataset.preferences.hideBalances,
    })

  // Recommendations based on last month's spending for unbudgeted categories
  const recommendations = useMemo(() => {
    const budgeted = new Set(dataset.budgets.map((b) => b.categoryId).filter(Boolean))
    return Array.from(prevSpend.entries())
      .filter(([catId, amt]) => !budgeted.has(catId) && amt >= 50_000)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([catId, amt]) => ({
        catId,
        name: catMap.get(catId)?.name ?? 'Category',
        suggestedMinor: Math.ceil(amt / 10_000) * 10_000,
        lastMonthMinor: amt,
      }))
  }, [prevSpend, dataset.budgets, catMap])

  const openCreate = () => {
    setEditing(null)
    setName('')
    setCategoryId('')
    setPeriod('monthly')
    setAmount('')
    setRollover(false)
    setThreshold('80')
    setModalOpen(true)
  }

  const openEdit = (b: Budget) => {
    setEditing(b)
    setName(b.name)
    setCategoryId(b.categoryId ?? '')
    setPeriod(b.period)
    setAmount(minorToInputString(b.amountMinor))
    setRollover(b.rollover)
    setThreshold(String(b.alertThresholdPct))
    setModalOpen(true)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    const amountMinor = parseAmountToMinor(amount)
    if (!name.trim() || amountMinor <= 0) {
      toast.error('Enter a valid name and budget amount')
      return
    }
    await upsertBudget({
      id: editing?.id,
      name: name.trim(),
      categoryId: categoryId || null,
      period,
      amountMinor,
      rollover,
      alertThresholdPct: Math.max(10, Math.min(100, Number(threshold) || 80)),
      active: editing?.active ?? true,
    })
    toast.success(editing ? 'Budget updated' : 'Budget created')
    setModalOpen(false)
  }

  return (
    <div className="animate-fade-in space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Budgets</h1>
          <p className="text-xs text-slate-500">
            Monthly, weekly, and category spending limits with optional rollover and alerts.
          </p>
        </div>
        <Button size="sm" onClick={openCreate}>
          <Plus className="h-3.5 w-3.5" /> Add Budget
        </Button>
      </div>

      {/* Essential vs Non-Essential */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle>Essential vs Non-Essential Spending ({monthKey})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="flex justify-between text-xs">
            <span>
              Essential: <strong>{fmt(essentialStats.essential)}</strong> (
              {percentOf(essentialStats.essential, essentialStats.total)}%)
            </span>
            <span>
              Non-Essential: <strong>{fmt(essentialStats.nonEssential)}</strong> (
              {percentOf(essentialStats.nonEssential, essentialStats.total)}%)
            </span>
          </div>
          <ProgressBar
            value={percentOf(essentialStats.essential, essentialStats.total)}
            colorClass="bg-teal-600"
          />
        </CardContent>
      </Card>

      {/* Budgets Grid */}
      {dataset.budgets.length === 0 ? (
        <EmptyState
          icon={<Target className="h-6 w-6" />}
          title="No budgets yet"
          description="Set monthly or weekly limits overall or per category to catch overspending early."
          action={<Button onClick={openCreate}>Create First Budget</Button>}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {dataset.budgets.map((b) => {
            const spendMap = b.period === 'weekly' ? weekSpend : monthSpend
            const spent = b.categoryId
              ? (spendMap.get(b.categoryId) ?? 0)
              : Array.from(spendMap.values()).reduce((s, v) => s + v, 0)
            const prevSpent = b.categoryId
              ? (prevSpend.get(b.categoryId) ?? 0)
              : Array.from(prevSpend.values()).reduce((s, v) => s + v, 0)
            const rolloverBonus =
              b.rollover && b.period === 'monthly' && prevSpent > 0
                ? Math.max(0, b.amountMinor - prevSpent)
                : 0
            const effectiveLimit = b.amountMinor + rolloverBonus
            const pct = percentOf(spent, effectiveLimit)
            const remaining = effectiveLimit - spent
            const statusColor =
              pct >= 100 ? 'bg-rose-600' : pct >= b.alertThresholdPct ? 'bg-amber-500' : 'bg-emerald-600'

            return (
              <Card key={b.id}>
                <CardContent className="pt-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold">{b.name}</h3>
                        <Badge variant="neutral" className="capitalize">{b.period}</Badge>
                        {b.rollover && <Badge variant="info">Rollover</Badge>}
                      </div>
                      <p className="text-[11px] text-slate-500">
                        {b.categoryId ? catMap.get(b.categoryId)?.name : 'All expense categories'}
                        {rolloverBonus > 0 ? ` · +${fmt(rolloverBonus)} rolled over` : ''}
                      </p>
                    </div>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(b)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => void deleteBudget(b.id)}>
                        <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                      </Button>
                    </div>
                  </div>

                  <div className="mt-4 flex items-baseline justify-between text-xs">
                    <span>
                      Spent <strong className="tabular-nums">{fmt(spent)}</strong> of{' '}
                      <strong className="tabular-nums">{fmt(effectiveLimit)}</strong>
                    </span>
                    <Badge variant={pct >= 100 ? 'danger' : pct >= b.alertThresholdPct ? 'warning' : 'success'}>
                      {pct}%
                    </Badge>
                  </div>
                  <ProgressBar value={pct} colorClass={statusColor} className="mt-2" />
                  <div className="mt-2 flex justify-between text-[11px] text-slate-500">
                    <span className={remaining < 0 ? 'font-medium text-rose-600' : ''}>
                      {remaining < 0 ? `Exceeded by ${fmt(Math.abs(remaining))}` : `${fmt(remaining)} remaining`}
                    </span>
                    <span>Last month: {fmt(prevSpent)}</span>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {/* Recommendations */}
      {recommendations.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lightbulb className="h-4 w-4 text-amber-500" />
              Budget Recommendations (from last month)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {recommendations.map((rec) => (
              <div
                key={rec.catId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/40"
              >
                <div>
                  <span className="font-semibold">{rec.name}</span>
                  <span className="ml-2 text-slate-500">
                    Last month: {fmt(rec.lastMonthMinor)} → Suggested: {fmt(rec.suggestedMinor)}
                  </span>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    void upsertBudget({
                      name: `${rec.name} Budget`,
                      categoryId: rec.catId,
                      period: 'monthly',
                      amountMinor: rec.suggestedMinor,
                      rollover: false,
                      alertThresholdPct: 80,
                      active: true,
                    })
                  }
                >
                  Apply Budget
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Budget' : 'Create Budget'}>
        <form onSubmit={handleSave} className="space-y-3.5">
          <div>
            <Label>Budget Name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Monthly Food Budget" required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Category (blank = Overall)</Label>
              <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                <option value="">All Categories (Overall)</option>
                {dataset.categories.filter((c) => !c.archived && c.kind !== 'income').map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Period</Label>
              <Select value={period} onChange={(e) => setPeriod(e.target.value as BudgetPeriod)}>
                <option value="monthly">Monthly</option>
                <option value="weekly">Weekly</option>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Limit Amount</Label>
              <Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} required />
            </div>
            <div>
              <Label>Alert Threshold (%)</Label>
              <Input type="number" min={10} max={100} value={threshold} onChange={(e) => setThreshold(e.target.value)} />
            </div>
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-xs">
            <input type="checkbox" checked={rollover} onChange={(e) => setRollover(e.target.checked)} />
            <span>{t.budgets.rollover}</span>
            <HelpTip text={t.help.rollover} />
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">{editing ? 'Save' : 'Create'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
