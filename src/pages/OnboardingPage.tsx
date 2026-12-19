import { ArrowRight, CheckCircle2, Sparkles, Wallet } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { parseAmountToMinor } from '../lib/money'
import { useMoneyFlow } from '../store/MoneyFlowContext'
import { Button, Card, CardContent, Input, Label, Select } from '../components/ui'

const DAY_LABELS = [
  { day: 0, label: 'Sun' },
  { day: 1, label: 'Mon' },
  { day: 2, label: 'Tue' },
  { day: 3, label: 'Wed' },
  { day: 4, label: 'Thu' },
  { day: 5, label: 'Fri' },
  { day: 6, label: 'Sat' },
]

export function OnboardingPage() {
  const navigate = useNavigate()
  const {
    todayKey,
    updatePreferences,
    upsertAccount,
    upsertRecurringRule,
    upsertSavingsGoal,
    loadSampleData,
  } = useMoneyFlow()

  const [step, setStep] = useState(1)
  const [currency, setCurrency] = useState('BDT')
  const [language, setLanguage] = useState<'en' | 'bn'>('en')
  const [salaryAmount, setSalaryAmount] = useState('')
  const [salaryDay, setSalaryDay] = useState('1')
  const [workingDays, setWorkingDays] = useState<number[]>([1, 2, 3, 4, 5])
  const [dailyTransport, setDailyTransport] = useState('')
  const [dailyFood, setDailyFood] = useState('')
  const [cashBalance, setCashBalance] = useState('')
  const [bankName, setBankName] = useState('Primary Bank')
  const [bankBalance, setBankBalance] = useState('')
  const [bkashBalance, setBkashBalance] = useState('')
  const [goalName, setGoalName] = useState('Emergency Fund')
  const [goalTarget, setGoalTarget] = useState('')

  const toggleDay = (day: number) => {
    setWorkingDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort(),
    )
  }

  const handleFinish = async () => {
    const bankAcc = await upsertAccount({
      name: bankName || 'Primary Bank',
      type: 'bank',
      currency,
      openingBalanceMinor: parseAmountToMinor(bankBalance),
      color: '#0284c7',
      includeInNetWorth: true,
      archived: false,
    })
    const cashAcc = await upsertAccount({
      name: 'Cash Wallet',
      type: 'cash',
      currency,
      openingBalanceMinor: parseAmountToMinor(cashBalance),
      color: '#16a34a',
      includeInNetWorth: true,
      archived: false,
    })
    const bkashAcc = await upsertAccount({
      name: 'bKash',
      type: 'bkash',
      currency,
      openingBalanceMinor: parseAmountToMinor(bkashBalance),
      color: '#e11d48',
      includeInNetWorth: true,
      archived: false,
    })

    const salMinor = parseAmountToMinor(salaryAmount)
    const transMinor = parseAmountToMinor(dailyTransport)
    const foodMinor = parseAmountToMinor(dailyFood)
    const dayNum = Math.max(1, Math.min(31, Number.parseInt(salaryDay, 10) || 1))

    if (salMinor > 0) {
      await upsertRecurringRule({
        title: 'Monthly Salary',
        type: 'income',
        amountMinor: salMinor,
        accountId: bankAcc.id,
        categoryId: 'cat_salary',
        frequency: 'monthly',
        dayOfMonth: dayNum,
        interval: 1,
        mode: 'pending',
        kind: 'salary',
        startDate: todayKey,
        status: 'active',
        payee: 'Employer',
      })
    }
    if (transMinor > 0) {
      await upsertRecurringRule({
        title: 'Office Commute',
        type: 'expense',
        amountMinor: transMinor,
        accountId: cashAcc.id,
        categoryId: 'cat_office_transport',
        frequency: 'working_days',
        daysOfWeek: workingDays,
        interval: 1,
        mode: 'pending',
        kind: 'office_transport',
        startDate: todayKey,
        status: 'active',
        payee: 'Office Transport',
      })
    }
    if (foodMinor > 0) {
      await upsertRecurringRule({
        title: 'Office Food',
        type: 'expense',
        amountMinor: foodMinor,
        accountId: bkashAcc.id,
        categoryId: 'cat_office_food',
        frequency: 'working_days',
        daysOfWeek: workingDays,
        interval: 1,
        mode: 'pending',
        kind: 'office_food',
        startDate: todayKey,
        status: 'active',
        payee: 'Office Lunch',
      })
    }

    const goalTargetMinor = parseAmountToMinor(goalTarget)
    if (goalTargetMinor > 0) {
      await upsertSavingsGoal({
        name: goalName || 'Emergency Fund',
        category: 'emergency',
        targetMinor: goalTargetMinor,
        priority: 'high',
        monthlyAllocationMinor: Math.round(goalTargetMinor / 12),
        color: '#059669',
        completed: false,
      })
    }

    await updatePreferences({
      currency,
      language,
      salaryAmountMinor: salMinor,
      salaryDayOfMonth: dayNum,
      workingDays: workingDays.length > 0 ? workingDays : [1, 2, 3, 4, 5],
      dailyTransportMinor: transMinor,
      dailyFoodMinor: foodMinor,
      onboardingCompleted: true,
    })

    toast.success('Welcome to MoneyFlow! Your workspace is ready.')
    navigate('/')
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-2xl flex-col justify-center py-6">
      <div className="mb-6 text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-700 text-xl font-bold text-white shadow-sm">
          ৳
        </div>
        <h1 className="text-2xl font-bold tracking-tight">Welcome to MoneyFlow</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Set up your real financial profile — no fictional numbers are assumed.
        </p>
      </div>

      <Card>
        <CardContent className="pt-6">
          {/* Progress steps */}
          <div className="mb-6 flex items-center justify-between gap-2">
            {[1, 2, 3].map((s) => (
              <div
                key={s}
                className={`h-1.5 flex-1 rounded-full transition-colors ${
                  s <= step ? 'bg-teal-600' : 'bg-slate-200 dark:bg-slate-800'
                }`}
              />
            ))}
          </div>

          {step === 1 && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Wallet className="h-4 w-4 text-teal-600" />
                Step 1: Currency & Opening Account Balances
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="ob-currency">Currency</Label>
                  <Select id="ob-currency" value={currency} onChange={(e) => setCurrency(e.target.value)}>
                    <option value="BDT">BDT (৳)</option>
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="GBP">GBP (£)</option>
                    <option value="INR">INR (₹)</option>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="ob-lang">Language</Label>
                  <Select
                    id="ob-lang"
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as 'en' | 'bn')}
                  >
                    <option value="en">English</option>
                    <option value="bn">বাংলা (Bengali)</option>
                  </Select>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="ob-bank-name">Primary Bank Name</Label>
                  <Input id="ob-bank-name" value={bankName} onChange={(e) => setBankName(e.target.value)} />
                </div>
                <div>
                  <Label htmlFor="ob-bank-bal">Bank Opening Balance</Label>
                  <Input
                    id="ob-bank-bal"
                    inputMode="decimal"
                    placeholder="0"
                    value={bankBalance}
                    onChange={(e) => setBankBalance(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="ob-cash-bal">Cash Wallet Balance</Label>
                  <Input
                    id="ob-cash-bal"
                    inputMode="decimal"
                    placeholder="0"
                    value={cashBalance}
                    onChange={(e) => setCashBalance(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="ob-bkash-bal">bKash Opening Balance</Label>
                  <Input
                    id="ob-bkash-bal"
                    inputMode="decimal"
                    placeholder="0"
                    value={bkashBalance}
                    onChange={(e) => setBkashBalance(e.target.value)}
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-3">
                <Button
                  variant="outline"
                  onClick={async () => {
                    await loadSampleData()
                    navigate('/')
                  }}
                >
                  <Sparkles className="h-4 w-4 text-amber-500" />
                  Explore with Sample Data
                </Button>
                <Button onClick={() => setStep(2)}>
                  Next <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <p className="text-sm font-semibold">
                Step 2: Monthly Salary & Office Schedule
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="ob-sal">Monthly Salary Amount (optional)</Label>
                  <Input
                    id="ob-sal"
                    inputMode="decimal"
                    placeholder="e.g. 50000"
                    value={salaryAmount}
                    onChange={(e) => setSalaryAmount(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="ob-sal-day">Salary Day of Month (1–31)</Label>
                  <Input
                    id="ob-sal-day"
                    type="number"
                    min={1}
                    max={31}
                    value={salaryDay}
                    onChange={(e) => setSalaryDay(e.target.value)}
                  />
                </div>
              </div>
              <div>
                <Label>Working Days (default Mon–Fri)</Label>
                <div className="mt-1 flex flex-wrap gap-2">
                  {DAY_LABELS.map((d) => {
                    const active = workingDays.includes(d.day)
                    return (
                      <button
                        key={d.day}
                        type="button"
                        onClick={() => toggleDay(d.day)}
                        className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                          active
                            ? 'border-teal-600 bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                            : 'border-slate-200 text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400'
                        }`}
                      >
                        {d.label}
                      </button>
                    )
                  })}
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="ob-trans">Daily Office Transport (optional)</Label>
                  <Input
                    id="ob-trans"
                    inputMode="decimal"
                    placeholder="e.g. 120"
                    value={dailyTransport}
                    onChange={(e) => setDailyTransport(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="ob-food">Daily Office Food (optional)</Label>
                  <Input
                    id="ob-food"
                    inputMode="decimal"
                    placeholder="e.g. 180"
                    value={dailyFood}
                    onChange={(e) => setDailyFood(e.target.value)}
                  />
                </div>
              </div>
              <div className="flex justify-between pt-3">
                <Button variant="outline" onClick={() => setStep(1)}>
                  Back
                </Button>
                <Button onClick={() => setStep(3)}>
                  Next <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <p className="text-sm font-semibold">Step 3: First Savings Goal (Optional)</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="ob-goal-name">Goal Name</Label>
                  <Input
                    id="ob-goal-name"
                    value={goalName}
                    onChange={(e) => setGoalName(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="ob-goal-target">Target Amount</Label>
                  <Input
                    id="ob-goal-target"
                    inputMode="decimal"
                    placeholder="e.g. 100000"
                    value={goalTarget}
                    onChange={(e) => setGoalTarget(e.target.value)}
                  />
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800/50 dark:text-slate-300">
                Recurring rules created here default to <strong>Pending Confirmation</strong> mode
                so nothing is recorded without your approval. You can switch any rule to Auto or
                Forecast anytime in Recurring.
              </div>
              <div className="flex justify-between pt-3">
                <Button variant="outline" onClick={() => setStep(2)}>
                  Back
                </Button>
                <Button onClick={handleFinish}>
                  <CheckCircle2 className="h-4 w-4" /> Finish Setup
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
