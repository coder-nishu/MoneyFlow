import {
  ArrowLeftRight,
  BarChart3,
  CalendarDays,
  Eye,
  EyeOff,
  HandCoins,
  LayoutDashboard,
  Moon,
  PiggyBank,
  Plus,
  Repeat,
  Search,
  Settings,
  Sparkles,
  Sun,
  Target,
  Trash2,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { formatMoney } from '../lib/money'
import { useMoneyFlow } from '../store/MoneyFlowContext'

interface CommandItem {
  id: string
  group: string
  label: string
  hint?: string
  icon: typeof Search
  action: () => void
}

export function CommandPalette({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const navigate = useNavigate()
  const {
    dataset,
    isDemoData,
    setQuickEntryOpen,
    updatePreferences,
    loadSampleData,
    resetAllData,
  } = useMoneyFlow()
  const [query, setQuery] = useState('')

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const items = useMemo<CommandItem[]>(() => {
    const go = (to: string) => () => {
      navigate(to)
      onClose()
    }
    const base: CommandItem[] = [
      {
        id: 'act-add',
        group: 'Quick Actions',
        label: 'Quick Add Transaction',
        hint: 'Shortcut: N',
        icon: Plus,
        action: () => {
          onClose()
          setQuickEntryOpen(true)
        },
      },
      {
        id: 'act-hide',
        group: 'Quick Actions',
        label: dataset.preferences.hideBalances ? 'Show Balances' : 'Hide Balances',
        hint: 'Shortcut: H',
        icon: dataset.preferences.hideBalances ? Eye : EyeOff,
        action: () => {
          void updatePreferences({ hideBalances: !dataset.preferences.hideBalances })
          onClose()
        },
      },
      {
        id: 'act-theme',
        group: 'Quick Actions',
        label: `Switch Theme (Current: ${dataset.preferences.theme})`,
        icon: dataset.preferences.theme === 'dark' ? Sun : Moon,
        action: () => {
          void updatePreferences({
            theme: dataset.preferences.theme === 'dark' ? 'light' : 'dark',
          })
          onClose()
        },
      },
      ...(isDemoData
        ? [
            {
              id: 'act-clear-demo',
              group: 'Quick Actions',
              label: 'Clear Demo Data & Start Fresh',
              icon: Trash2,
              action: () => {
                void resetAllData()
                onClose()
              },
            },
          ]
        : [
            {
              id: 'act-load-demo',
              group: 'Quick Actions',
              label: 'Load Sample Demo Data',
              icon: Sparkles,
              action: () => {
                void loadSampleData()
                onClose()
              },
            },
          ]),
      { id: 'nav-dash', group: 'Pages', label: 'Dashboard', icon: LayoutDashboard, action: go('/') },
      { id: 'nav-tx', group: 'Pages', label: 'Transactions', icon: ArrowLeftRight, action: go('/transactions') },
      { id: 'nav-acc', group: 'Pages', label: 'Accounts & Wallets', icon: Wallet, action: go('/accounts') },
      { id: 'nav-cal', group: 'Pages', label: 'Financial Calendar', icon: CalendarDays, action: go('/calendar') },
      { id: 'nav-rec', group: 'Pages', label: 'Recurring Rules', icon: Repeat, action: go('/recurring') },
      { id: 'nav-bgt', group: 'Pages', label: 'Budgets', icon: Target, action: go('/budgets') },
      { id: 'nav-sav', group: 'Pages', label: 'Savings Goals', icon: PiggyBank, action: go('/savings') },
      { id: 'nav-frc', group: 'Pages', label: 'Forecast & Affordability', icon: TrendingUp, action: go('/forecast') },
      { id: 'nav-loan', group: 'Pages', label: 'People & Loans', icon: HandCoins, action: go('/loans') },
      { id: 'nav-rep', group: 'Pages', label: 'Reports & Export', icon: BarChart3, action: go('/reports') },
      { id: 'nav-set', group: 'Pages', label: 'Settings & Backup', icon: Settings, action: go('/settings') },
    ]

    const q = query.trim().toLowerCase()
    const matchingTxs: CommandItem[] = q
      ? dataset.transactions
          .filter(
            (tx) =>
              !tx.deletedAt &&
              `${tx.payee ?? ''} ${tx.notes ?? ''} ${tx.dateKey}`.toLowerCase().includes(q),
          )
          .slice(0, 5)
          .map((tx) => ({
            id: `tx-${tx.id}`,
            group: 'Recent Matches',
            label: `${tx.payee || tx.type} — ${formatMoney(tx.amountMinor, {
              currency: dataset.preferences.currency,
              hide: dataset.preferences.hideBalances,
            })}`,
            hint: tx.dateKey,
            icon: ArrowLeftRight,
            action: go('/transactions'),
          }))
      : []

    const filteredBase = q
      ? base.filter((item) => item.label.toLowerCase().includes(q))
      : base

    return [...filteredBase, ...matchingTxs]
  }, [
    dataset,
    isDemoData,
    query,
    navigate,
    onClose,
    setQuickEntryOpen,
    updatePreferences,
    loadSampleData,
    resetAllData,
  ])

  if (!open) return null

  const groups = Array.from(new Set(items.map((i) => i.group)))

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/50 p-4 pt-[12vh] backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          setQuery('')
          onClose()
        }
      }}
    >
      <div className="animate-fade-in w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2.5 border-b border-slate-100 px-4 py-3 dark:border-slate-800">
          <Search className="h-4 w-4 text-slate-400" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && items[0]) {
                e.preventDefault()
                items[0].action()
                setQuery('')
              }
            }}
            placeholder="Jump to page, action, or search transactions..."
            className="flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100"
          />
          <kbd className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-slate-800">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {items.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">No matching commands found.</p>
          ) : (
            groups.map((group) => (
              <div key={group} className="mb-2 last:mb-0">
                <p className="px-2.5 py-1 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                  {group}
                </p>
                {items
                  .filter((i) => i.group === group)
                  .map((item) => {
                    const Icon = item.icon
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          item.action()
                          setQuery('')
                        }}
                        className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-teal-50 hover:text-teal-800 dark:text-slate-200 dark:hover:bg-teal-950/50 dark:hover:text-teal-200"
                      >
                        <Icon className="h-4 w-4 shrink-0 text-slate-400" />
                        <span className="flex-1 truncate">{item.label}</span>
                        {item.hint && (
                          <span className="text-[10px] text-slate-400">{item.hint}</span>
                        )}
                      </button>
                    )
                  })}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
