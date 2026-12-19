import {
  ArrowLeftRight,
  BarChart3,
  Bell,
  CalendarDays,
  Cloud,
  CloudOff,
  Eye,
  EyeOff,
  HandCoins,
  LayoutDashboard,
  Lock,
  Menu,
  Moon,
  PiggyBank,
  Plus,
  RefreshCw,
  Repeat,
  Settings,
  Sun,
  Target,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { cn } from '../lib/utils'
import { useMoneyFlow } from '../store/MoneyFlowContext'
import { QuickEntryModal } from './QuickEntryModal'
import { Badge, Button } from './ui'

export function Layout({ children }: { children: ReactNode }) {
  const navigate = useNavigate()
  const {
    t,
    dataset,
    mode,
    isOnline,
    pendingSyncCount,
    isSyncing,
    syncNow,
    updatePreferences,
    unreadNotificationCount,
    markAllNotificationsRead,
    lockApp,
    quickEntryOpen,
    setQuickEntryOpen,
  } = useMoneyFlow()

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)

  // Desktop keyboard shortcuts: N or Cmd/Ctrl+K opens Quick Entry
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setQuickEntryOpen(true)
      } else if (!inInput && e.key.toLowerCase() === 'n' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault()
        setQuickEntryOpen(true)
      } else if (!inInput && e.key.toLowerCase() === 'h' && !e.metaKey && !e.ctrlKey) {
        void updatePreferences({ hideBalances: !dataset.preferences.hideBalances })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [setQuickEntryOpen, updatePreferences, dataset.preferences.hideBalances])

  const navItems = [
    { to: '/', label: t.nav.dashboard, icon: LayoutDashboard },
    { to: '/transactions', label: t.nav.transactions, icon: ArrowLeftRight },
    { to: '/accounts', label: t.nav.accounts, icon: Wallet },
    { to: '/recurring', label: t.nav.recurring, icon: Repeat },
    { to: '/calendar', label: t.nav.calendar, icon: CalendarDays },
    { to: '/loans', label: t.nav.loans, icon: HandCoins },
    { to: '/budgets', label: t.nav.budgets, icon: Target },
    { to: '/savings', label: t.nav.savings, icon: PiggyBank },
    { to: '/forecast', label: t.nav.forecast, icon: TrendingUp },
    { to: '/reports', label: t.nav.reports, icon: BarChart3 },
    { to: '/settings', label: t.nav.settings, icon: Settings },
  ]

  const mobileTabs = [
    navItems[0],
    navItems[1],
    navItems[2],
    navItems[5],
    navItems[10],
  ]

  const cycleTheme = () => {
    const next =
      dataset.preferences.theme === 'light'
        ? 'dark'
        : dataset.preferences.theme === 'dark'
          ? 'system'
          : 'light'
    void updatePreferences({ theme: next })
  }

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex dark:border-slate-800 dark:bg-slate-900">
        <div className="flex h-15 items-center gap-2.5 border-b border-slate-100 px-5 dark:border-slate-800">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-700 text-sm font-bold text-white dark:bg-teal-600">
            ৳
          </div>
          <div>
            <span className="text-base font-bold tracking-tight">{t.appName}</span>
            <p className="text-[10px] font-medium text-slate-400">Personal Finance</p>
          </div>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-3" aria-label="Main navigation">
          {navItems.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100',
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            )
          })}
        </nav>

        <div className="border-t border-slate-100 p-3 dark:border-slate-800">
          <Button
            className="w-full justify-center"
            onClick={() => setQuickEntryOpen(true)}
          >
            <Plus className="h-4 w-4" />
            {t.quickAdd}
            <kbd className="ml-auto hidden rounded bg-white/20 px-1.5 py-0.5 text-[10px] font-normal xl:inline">
              N
            </kbd>
          </Button>
          <p className="mt-2 text-center text-[10px] text-slate-400">
            Shortcuts: N (add) · H (hide ৳)
          </p>
        </div>
      </aside>

      {/* Mobile Slide-Over Menu */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]" />
          <aside
            className="relative z-10 flex h-full w-64 flex-col bg-white shadow-xl dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex h-14 items-center justify-between border-b border-slate-100 px-4 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-teal-700 text-xs font-bold text-white">
                  ৳
                </div>
                <span className="font-bold">{t.appName}</span>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setMobileMenuOpen(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-3">
              {navItems.map((item) => {
                const Icon = item.icon
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium',
                        isActive
                          ? 'bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                          : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800',
                      )
                    }
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </NavLink>
                )
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-slate-200 bg-white/90 px-4 backdrop-blur lg:px-6 dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </Button>
            <div className="flex items-center gap-2">
              <Badge variant={mode === 'cloud' ? 'teal' : 'neutral'}>
                {mode === 'cloud' ? (
                  <Cloud className="h-3 w-3" />
                ) : (
                  <CloudOff className="h-3 w-3" />
                )}
                {mode === 'cloud' ? t.cloudSync : t.localMode}
              </Badge>
              {!isOnline && <Badge variant="warning">{t.offline}</Badge>}
              {pendingSyncCount > 0 && (
                <button
                  type="button"
                  onClick={() => void syncNow()}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:bg-amber-950/60 dark:text-amber-300"
                >
                  <RefreshCw className={cn('h-3 w-3', isSyncing && 'animate-spin')} />
                  {pendingSyncCount} {t.pendingSync}
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              onClick={() =>
                void updatePreferences({ hideBalances: !dataset.preferences.hideBalances })
              }
              title={dataset.preferences.hideBalances ? 'Show balances (H)' : 'Hide balances (H)'}
              aria-label="Toggle balance visibility"
            >
              {dataset.preferences.hideBalances ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </Button>

            <Button
              variant="ghost"
              size="sm"
              className="px-2 text-xs font-semibold"
              onClick={() =>
                void updatePreferences({
                  language: dataset.preferences.language === 'en' ? 'bn' : 'en',
                })
              }
              title="Switch English / বাংলা"
            >
              {dataset.preferences.language === 'en' ? 'বাং' : 'EN'}
            </Button>

            <Button
              variant="ghost"
              size="icon"
              onClick={cycleTheme}
              title={`Theme: ${dataset.preferences.theme}`}
              aria-label="Toggle theme"
            >
              {dataset.preferences.theme === 'dark' ? (
                <Moon className="h-4 w-4" />
              ) : (
                <Sun className="h-4 w-4" />
              )}
            </Button>

            {dataset.preferences.privacyLockEnabled && dataset.preferences.privacyPinHash && (
              <Button
                variant="ghost"
                size="icon"
                onClick={lockApp}
                title="Lock MoneyFlow"
                aria-label="Lock app"
              >
                <Lock className="h-4 w-4" />
              </Button>
            )}

            <div className="relative">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadNotificationCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-rose-500" />
                )}
              </Button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl border border-slate-200 bg-white p-3 shadow-lg dark:border-slate-800 dark:bg-slate-900">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-semibold">Notifications</span>
                    {unreadNotificationCount > 0 && (
                      <button
                        type="button"
                        onClick={() => void markAllNotificationsRead()}
                        className="cursor-pointer text-[11px] text-teal-600 hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  {dataset.notifications.length === 0 ? (
                    <p className="py-4 text-center text-xs text-slate-400">All caught up!</p>
                  ) : (
                    <div className="max-h-72 space-y-2 overflow-y-auto">
                      {dataset.notifications.slice(0, 8).map((n) => (
                        <div
                          key={n.id}
                          onClick={() => {
                            if (n.actionUrl) navigate(n.actionUrl)
                            setNotifOpen(false)
                          }}
                          className={cn(
                            'cursor-pointer rounded-lg p-2.5 text-xs transition',
                            n.read
                              ? 'bg-slate-50 dark:bg-slate-800/40'
                              : 'bg-teal-50/70 dark:bg-teal-950/30',
                          )}
                        >
                          <p className="font-medium text-slate-900 dark:text-slate-100">{n.title}</p>
                          <p className="mt-0.5 text-slate-500 dark:text-slate-400">{n.message}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-5 pb-24 lg:px-6 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Floating Action Button (Mobile & Tablet) */}
      <button
        type="button"
        onClick={() => setQuickEntryOpen(true)}
        aria-label="Quick add transaction"
        className="no-print fixed right-4 bottom-20 z-30 flex h-13 w-13 cursor-pointer items-center justify-center rounded-full bg-teal-700 text-white shadow-lg transition hover:bg-teal-600 active:scale-95 lg:hidden dark:bg-teal-600"
      >
        <Plus className="h-6 w-6" />
      </button>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="no-print fixed right-0 bottom-0 left-0 z-30 flex h-16 items-center justify-around border-t border-slate-200 bg-white/95 px-2 backdrop-blur lg:hidden dark:border-slate-800 dark:bg-slate-900/95"
      >
        {mobileTabs.map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                cn(
                  'flex flex-col items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-medium transition',
                  isActive
                    ? 'text-teal-700 dark:text-teal-400'
                    : 'text-slate-500 dark:text-slate-400',
                )
              }
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </NavLink>
          )
        })}
      </nav>

      <QuickEntryModal open={quickEntryOpen} onClose={() => setQuickEntryOpen(false)} />
    </div>
  )
}
