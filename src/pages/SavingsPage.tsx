import { Pencil, PiggyBank, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Label,
  Modal,
  ProgressBar,
  Select,
} from '../components/ui'
import { formatMoney, minorToInputString, parseAmountToMinor, percentOf } from '../lib/money'
import { useMoneyFlow } from '../store/MoneyFlowContext'
import type { GoalCategory, GoalPriority, SavingsGoal } from '../types/domain'

export function SavingsPage() {
  const {
    dataset,
    todayKey,
    upsertSavingsGoal,
    deleteSavingsGoal,
    addGoalAllocation,
  } = useMoneyFlow()

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<SavingsGoal | null>(null)
  const [allocGoal, setAllocGoal] = useState<SavingsGoal | null>(null)
  const [allocAmount, setAllocAmount] = useState('')
  const [allocNote, setAllocNote] = useState('')

  const [name, setName] = useState('')
  const [category, setCategory] = useState<GoalCategory>('emergency')
  const [target, setTarget] = useState('')
  const [targetDate, setTargetDate] = useState('')
  const [priority, setPriority] = useState<GoalPriority>('high')
  const [monthlyAlloc, setMonthlyAlloc] = useState('')
  const [color, setColor] = useState('#059669')

  const fmt = (minor: number) =>
    formatMoney(minor, {
      currency: dataset.preferences.currency,
      locale: dataset.preferences.language,
      hide: dataset.preferences.hideBalances,
    })

  const openCreate = () => {
    setEditing(null)
    setName('')
    setCategory('emergency')
    setTarget('')
    setTargetDate('')
    setPriority('medium')
    setMonthlyAlloc('')
    setColor('#059669')
    setModalOpen(true)
  }

  const openEdit = (g: SavingsGoal) => {
    setEditing(g)
    setName(g.name)
    setCategory(g.category)
    setTarget(minorToInputString(g.targetMinor))
    setTargetDate(g.targetDate ?? '')
    setPriority(g.priority)
    setMonthlyAlloc(minorToInputString(g.monthlyAllocationMinor))
    setColor(g.color)
    setModalOpen(true)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    const targetMinor = parseAmountToMinor(target)
    if (!name.trim() || targetMinor <= 0) {
      toast.error('Enter a goal name and positive target')
      return
    }
    await upsertSavingsGoal({
      id: editing?.id,
      name: name.trim(),
      category,
      targetMinor,
      targetDate: targetDate || null,
      priority,
      monthlyAllocationMinor: parseAmountToMinor(monthlyAlloc),
      color,
      completed: editing?.completed ?? false,
    })
    toast.success(editing ? 'Savings goal updated' : 'Savings goal created')
    setModalOpen(false)
  }

  const totalTarget = dataset.savingsGoals.reduce((s, g) => s + g.targetMinor, 0)
  const totalAllocated = dataset.goalAllocations.reduce((s, a) => s + a.amountMinor, 0)

  return (
    <div className="animate-fade-in space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Savings & Financial Goals</h1>
          <p className="text-xs text-slate-500">
            Goal allocations earmark your money without double-counting as expenses or duplicating account balances.
          </p>
        </div>
        <Button size="sm" onClick={openCreate}>
          <Plus className="h-3.5 w-3.5" /> New Goal
        </Button>
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-4 pt-5 pb-5">
          <div>
            <p className="text-xs text-slate-500">Total Allocated Across All Goals</p>
            <p className="text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {fmt(totalAllocated)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-slate-500">Combined Target</p>
            <p className="text-lg font-semibold tabular-nums">{fmt(totalTarget)}</p>
          </div>
          <div className="w-full">
            <ProgressBar value={percentOf(totalAllocated, totalTarget)} colorClass="bg-emerald-600" />
          </div>
        </CardContent>
      </Card>

      {dataset.savingsGoals.length === 0 ? (
        <EmptyState
          icon={<PiggyBank className="h-6 w-6" />}
          title="No savings goals yet"
          description="Create targets for Emergency Fund, Travel, Electronics, Education, or future purchases."
          action={<Button onClick={openCreate}>Create First Goal</Button>}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {dataset.savingsGoals.map((goal) => {
            const allocs = dataset.goalAllocations.filter((a) => a.goalId === goal.id)
            const currentMinor = allocs.reduce((s, a) => s + a.amountMinor, 0)
            const pct = percentOf(currentMinor, goal.targetMinor)
            return (
              <Card key={goal.id}>
                <CardHeader className="pb-2">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: goal.color }} />
                      {goal.name}
                      <Badge variant={goal.priority === 'high' ? 'danger' : goal.priority === 'medium' ? 'warning' : 'neutral'} className="capitalize">
                        {goal.priority}
                      </Badge>
                    </CardTitle>
                    <p className="mt-0.5 text-[11px] capitalize text-slate-500">
                      {goal.category}
                      {goal.targetDate ? ` · Target ${goal.targetDate}` : ''}
                    </p>
                  </div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(goal)}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => void deleteSavingsGoal(goal.id)}>
                      <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-baseline justify-between text-xs">
                    <span className="font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                      {fmt(currentMinor)}
                    </span>
                    <span className="text-slate-500">
                      {pct}% of {fmt(goal.targetMinor)}
                    </span>
                  </div>
                  <ProgressBar value={pct} colorClass="bg-emerald-600" />
                  {goal.monthlyAllocationMinor > 0 && (
                    <p className="text-[11px] text-slate-500">
                      Planned monthly allocation: <strong>{fmt(goal.monthlyAllocationMinor)}</strong>
                    </p>
                  )}
                  <div className="flex justify-between pt-1">
                    <Button
                      size="sm"
                      onClick={() => {
                        setAllocGoal(goal)
                        setAllocAmount(minorToInputString(goal.monthlyAllocationMinor))
                        setAllocNote('')
                      }}
                    >
                      Contribute / Adjust
                    </Button>
                    {allocs.length > 0 && (
                      <span className="self-center text-[11px] text-slate-400">
                        {allocs.length} contribution{allocs.length === 1 ? '' : 's'}
                      </span>
                    )}
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Goal' : 'Create Savings Goal'}>
        <form onSubmit={handleSave} className="space-y-3">
          <div>
            <Label>Goal Name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Emergency Fund" required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Category</Label>
              <Select value={category} onChange={(e) => setCategory(e.target.value as GoalCategory)}>
                <option value="emergency">Emergency Fund</option>
                <option value="travel">Travel</option>
                <option value="electronics">Electronics</option>
                <option value="education">Education</option>
                <option value="purchase">Future Purchase</option>
                <option value="custom">Custom</option>
              </Select>
            </div>
            <div>
              <Label>Priority</Label>
              <Select value={priority} onChange={(e) => setPriority(e.target.value as GoalPriority)}>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Target Amount</Label>
              <Input inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} required />
            </div>
            <div>
              <Label>Monthly Allocation (opt)</Label>
              <Input inputMode="decimal" value={monthlyAlloc} onChange={(e) => setMonthlyAlloc(e.target.value)} placeholder="0" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Target Date (opt)</Label>
              <Input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
            </div>
            <div>
              <Label>Color</Label>
              <Input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-9 p-1" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">{editing ? 'Save' : 'Create'}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(allocGoal)} onClose={() => setAllocGoal(null)} title={`Allocate to ${allocGoal?.name ?? ''}`}>
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            if (!allocGoal) return
            const amt = parseAmountToMinor(allocAmount)
            if (amt === 0) return
            await addGoalAllocation(allocGoal.id, amt, todayKey, allocNote || undefined)
            setAllocGoal(null)
          }}
          className="space-y-3"
        >
          <p className="text-xs text-slate-500">
            Use a negative number to withdraw from this goal allocation.
          </p>
          <div>
            <Label>Amount</Label>
            <Input inputMode="decimal" value={allocAmount} onChange={(e) => setAllocAmount(e.target.value)} required />
          </div>
          <div>
            <Label>Notes (optional)</Label>
            <Input value={allocNote} onChange={(e) => setAllocNote(e.target.value)} placeholder="Monthly savings transfer" />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setAllocGoal(null)}>Cancel</Button>
            <Button type="submit">Save Allocation</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
