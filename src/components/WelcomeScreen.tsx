import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  HandCoins,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMoneyFlow } from '../store/MoneyFlowContext'
import { GoogleIcon } from './GoogleIcon'
import { Badge, Button, Card } from './ui'

const HIGHLIGHTS = [
  {
    icon: Wallet,
    title: 'Double-entry accuracy',
    desc: 'Cash, Bank, bKash, Nagad, Rocket & cards with integer poisha precision.',
  },
  {
    icon: CalendarClock,
    title: 'Smart salary & office rules',
    desc: 'Auto-track Mon–Fri commute & lunch with holiday, leave & WFH overrides.',
  },
  {
    icon: HandCoins,
    title: 'People & Loans',
    desc: 'Partial repayments, due dates & interest kept separate from expenses.',
  },
  {
    icon: TrendingUp,
    title: 'Safe-to-spend forecast',
    desc: 'Know exactly what you can spend today before your next payday.',
  },
]

export function WelcomeScreen() {
  const { health, authUser, loadSampleData } = useMoneyFlow()
  const [loadingDemo, setLoadingDemo] = useState(false)

  const handleDemo = async () => {
    setLoadingDemo(true)
    try {
      await loadSampleData()
    } finally {
      setLoadingDemo(false)
    }
  }

  return (
    <div className="animate-fade-in grid min-h-[calc(100vh-8rem)] items-center gap-8 lg:grid-cols-12">
      {/* Left: Value Proposition & Visual Preview */}
      <div className="space-y-6 lg:col-span-7">
        <div className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50/80 px-3 py-1 text-xs font-medium text-teal-800 dark:border-teal-900/60 dark:bg-teal-950/40 dark:text-teal-300">
          <Sparkles className="h-3.5 w-3.5" />
          Personal finance built for BDT (৳) & everyday clarity
        </div>

        <div className="space-y-3">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl lg:text-[42px] lg:leading-[1.12] dark:text-slate-50">
            Every taka tracked, forecasted, and calm.
          </h1>
          <p className="max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base dark:text-slate-400">
            MoneyFlow combines a fast 5-second expense logger with a balanced double-entry ledger,
            office-schedule automation, loan tracking, and offline-first sync.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {HIGHLIGHTS.map((item) => {
            const Icon = item.icon
            return (
              <div
                key={item.title}
                className="flex items-start gap-3 rounded-xl border border-slate-200/80 bg-white/80 p-3.5 dark:border-slate-800 dark:bg-slate-900/60"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                    {item.desc}
                  </p>
                </div>
              </div>
            )
          })}
        </div>

        {/* Mini Preview Strip */}
        <div className="hidden items-center gap-4 rounded-xl border border-slate-200/80 bg-slate-900 px-5 py-3.5 text-white sm:flex dark:border-slate-800 dark:bg-slate-900/90">
          <div>
            <p className="text-[10px] font-medium tracking-wider text-slate-400 uppercase">
              Example Snapshot
            </p>
            <p className="text-lg font-bold tabular-nums">৳27,400</p>
          </div>
          <div className="h-8 w-px bg-slate-700" />
          <div>
            <p className="text-[10px] text-slate-400">Safe to Spend Today</p>
            <p className="text-sm font-semibold text-emerald-400 tabular-nums">৳650 / day</p>
          </div>
          <div className="h-8 w-px bg-slate-700" />
          <div>
            <p className="text-[10px] text-slate-400">Quick Entry</p>
            <p className="font-mono text-xs text-teal-300">&ldquo;Rickshaw 60 bKash&rdquo;</p>
          </div>
          <Badge variant="teal" className="ml-auto bg-teal-500/20 text-teal-200">
            Offline Ready
          </Badge>
        </div>
      </div>

      {/* Right: Crisp Auth / Get Started Card */}
      <Card className="p-6 shadow-md sm:p-7 lg:col-span-5">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 text-lg font-bold text-white shadow-xs">
            ৳
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {authUser ? `Welcome, ${authUser.name.split(' ')[0]}` : 'Get started with MoneyFlow'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {authUser
                ? 'Signed in & syncing to Neon PostgreSQL'
                : 'Choose how you want to begin'}
            </p>
          </div>
        </div>

        <div className="space-y-3">
          {/* Primary Google Sign-In */}
          {!authUser && health?.authConfigured && (
            <>
              <a href="/api/auth/google" className="block">
                <Button
                  size="lg"
                  variant="outline"
                  className="h-11 w-full justify-center gap-2.5 border-slate-300 bg-white text-sm font-semibold text-slate-800 shadow-xs hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:bg-slate-800"
                >
                  <GoogleIcon className="h-4 w-4" />
                  Continue with Google
                </Button>
              </a>
              <p className="text-center text-[11px] text-slate-400">
                Syncs securely with Neon PostgreSQL · Optional Google Sheets backup
              </p>
              <div className="relative py-2">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-200 dark:border-slate-800" />
                </div>
                <div className="relative flex justify-center">
                  <span className="bg-white px-2 text-[10px] font-medium tracking-wider text-slate-400 uppercase dark:bg-slate-900">
                    Or set up workspace
                  </span>
                </div>
              </div>
            </>
          )}

          {/* Setup Wizard */}
          <Link to="/onboarding" className="block">
            <Button size="lg" className="h-11 w-full justify-between">
              <span>Start Onboarding Wizard</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>

          {/* 1-Click Demo Data */}
          <Button
            size="lg"
            variant="secondary"
            className="h-11 w-full justify-center gap-2"
            disabled={loadingDemo}
            onClick={() => void handleDemo()}
          >
            <Sparkles className="h-4 w-4 text-amber-500" />
            {loadingDemo ? 'Loading Demo Data...' : 'Explore with Sample Data'}
          </Button>

          {/* Manual Account Creation */}
          <Link to="/accounts" className="block">
            <Button variant="ghost" size="sm" className="w-full text-xs text-slate-500">
              Skip wizard & create an account manually
            </Button>
          </Link>
        </div>

        <div className="mt-6 space-y-2 border-t border-slate-100 pt-4 text-[11px] text-slate-500 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-teal-600" />
            <span>Private by design — your data stays isolated to your account.</span>
          </div>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
            <span>Demo data is clearly tagged and can be cleared in 1 click anytime.</span>
          </div>
        </div>
      </Card>
    </div>
  )
}
