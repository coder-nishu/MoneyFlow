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
  LogOut,
  Menu,
  Moon,
  PiggyBank,
  Plus,
  RefreshCw,
  Repeat,
  Search,
  Settings,
  Sparkles,
  Sun,
  Target,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { cn } from '../lib/utils'
import { useMoneyFlow } from '../store/MoneyFlowContext'
import { CommandPalette } from './CommandPalette'
import { GoogleIcon } from './GoogleIcon'
import { QuickEntryModal } from './QuickEntryModal'
import { Badge, Button } from './ui'

export function Layout({ children }: { children: ReactNode }) {
  const navigate = useNavigate()
  const {
    t,
    dataset,
    authUser,
    health,
    mode,
    isDemoData,
    isOnline,
    pendingSyncCount,
    isSyncing,
    syncNow,
    signOut,
    updatePreferences,
    unreadNotificationCount,
    markAllNotificationsRead,
    lockApp,
    quickEntryOpen,
    setQuickEntryOpen,
  } = useMoneyFlow()

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [commandOpen, setCommandOpen] = useState(false)

  // Desktop keyboard shortcuts: Cmd/Ctrl+K opens Command Palette, N opens Quick Entry, H hides balances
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
        setCommandOpen((o) => !o)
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

  const navGroups: Array<{
    heading: string
    items: Array<{ to: string; label: string; icon: typeof LayoutDashboard }>
  }> = [
    {
      heading: 'Overview',
      items: [
        { to: '/', label: t.nav.dashboard, icon: LayoutDashboard },
        { to: '/transactions', label: t.nav.transactions, icon: ArrowLeftRight },
        { to: '/accounts', label: t.nav.accounts, icon: Wallet },
        { to: '/calendar', label: t.nav.calendar, icon: CalendarDays },
      ],
    },
    {
      heading: 'Planning',
      items: [
        { to: '/recurring', label: t.nav.recurring, icon: Repeat },
        { to: '/budgets', label: t.nav.budgets, icon: Target },
        { to: '/savings', label: t.nav.savings, icon: PiggyBank },
        { to: '/forecast', label: t.nav.forecast, icon: TrendingUp },
      ],
    },
    {
      heading: 'More',
      items: [
        { to: '/loans', label: t.nav.loans, icon: HandCoins },
        { to: '/reports', label: t.nav.reports, icon: BarChart3 },
        { to: '/settings', label: t.nav.settings, icon: Settings },
      ],
    },
  ]

  const allNav = navGroups.flatMap((g) => g.items)
  const mobileLeftTabs = [allNav[0], allNav[1]] // Home, Transactions
  const mobileRightTabs = [allNav[5]] // Budgets (plus More menu button)

  const cycleTheme = () => {
    const next =
      dataset.preferences.theme === 'light'
        ? 'dark'
        : dataset.preferences.theme === 'dark'
          ? 'system'
          : 'light'
    void updatePreferences({ theme: next })
  }

  const renderUserCard = (compact = false) => {
    if (authUser) {
      return (
        <div className={cn('flex items-center gap-2.5 rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/60', compact && 'p-2')}>
          {authUser.avatarUrl ? (
            <img
              src={authUser.avatarUrl}
              alt={authUser.name}
              className="h-8 w-8 rounded-full object-cover ring-1 ring-slate-200 dark:ring-slate-700"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal-700 text-xs font-bold text-white">
              {authUser.name.slice(0, 1).toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
              {authUser.name}
            </p>
            <p className="truncate text-[10px] text-slate-500">{authUser.email}</p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 shrink-0"
            title="Sign out"
            aria-label="Sign out"
            onClick={() => void signOut()}
          >
            <LogOut className="h-3.5 w-3.5 text-slate-500" />
          </Button>
        </div>
      )
    }

    if (health?.authConfigured) {
      return (
        <a href="/api/auth/google" className="block">
          <Button
            variant="outline"
            size="sm"
            className="w-full justify-center gap-2 border-slate-300 bg-white text-xs font-semibold shadow-2xs hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950"
          >
            <GoogleIcon className="h-3.5 w-3.5" />
            Sign in with Google
          </Button>
        </a>
      )
    }

    return null
  }

  return (
    <div className="flex min-h-screen bg-slate-50/80 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-slate-200/80 bg-white lg:flex dark:border-slate-800/80 dark:bg-slate-900">
        <div className="flex h-15 items-center justify-between border-b border-slate-100 px-5 dark:border-slate-800">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-700 text-sm font-bold text-white shadow-xs dark:bg-teal-600">
              ৳
            </div>
            <div>
              <span className="text-base font-bold tracking-tight">{t.appName}</span>
              <p className="text-[10px] font-medium text-slate-400">Personal Finance</p>
            </div>
          </Link>
        </div>

        {/* Quick Add directly under brand for fastest access */}
        <div className="px-3 pt-3 pb-1">
          <Button
            className="w-full justify-center shadow-xs"
            onClick={() => setQuickEntryOpen(true)}
          >
            <Plus className="h-4 w-4" />
            {t.quickAdd}
            <kbd className="ml-auto hidden rounded bg-white/20 px-1.5 py-0.5 text-[10px] font-normal xl:inline">
              N
            </kbd>
          </Button>
        </div>

        <nav className="flex-1 space-y-4 overflow-y-auto px-3 py-3" aria-label="Main navigation">
          {navGroups.map((group) => (
            <div key={group.heading} className="space-y-0.5">
              <p className="px-3 pb-1 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                {group.heading}
              </p>
              {group.items.map((item) => {
                const Icon = item.icon
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors',
                        isActive
                          ? 'bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                          : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100',
                      )
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                )
              })}
            </div>
          ))}
        </nav>

        <div className="space-y-2 border-t border-slate-100 p-3 dark:border-slate-800">
          {renderUserCard()}
          <p className="text-center text-[10px] text-slate-400">
            <kbd className="font-mono">⌘K</kbd> search · <kbd className="font-mono">N</kbd> add · <kbd className="font-mono">H</kbd> hide ৳
          </p>
          <p className="flex items-center justify-center gap-2 text-[10px] text-slate-400">
            <Link to="/contact" className="hover:text-teal-600 hover:underline dark:hover:text-teal-400">
              Contact
            </Link>
            <span>·</span>
            <Link to="/privacy" className="hover:text-teal-600 hover:underline dark:hover:text-teal-400">
              Privacy Policy
            </Link>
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
            className="relative z-10 flex h-full w-72 flex-col bg-white shadow-xl dark:bg-slate-900"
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
            <nav className="flex-1 space-y-4 overflow-y-auto px-3 py-3">
              {navGroups.map((group) => (
                <div key={group.heading} className="space-y-0.5">
                  <p className="px-3 pb-1 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    {group.heading}
                  </p>
                  {group.items.map((item) => {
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
                </div>
              ))}
            </nav>
            <div className="border-t border-slate-100 p-3 dark:border-slate-800">
              {renderUserCard(true)}
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-md lg:px-6 dark:border-slate-800/80 dark:bg-slate-900/90">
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
              {mode === 'cloud' && pendingSyncCount > 0 && isOnline && !isSyncing ? (
                <button
                  type="button"
                  onClick={() => void syncNow()}
                  title="Sync now"
                  className="cursor-pointer"
                >
                  <Badge variant="warning" className="transition hover:opacity-80">
                    <RefreshCw className="h-3 w-3" />
                    {pendingSyncCount} Pending
                  </Badge>
                </button>
              ) : (
                <Link to="/settings" title="View sync & account status">
                  <Badge
                    variant={
                      mode === 'cloud'
                        ? isSyncing
                          ? 'info'
                          : !isOnline
                            ? 'warning'
                            : 'success'
                        : isDemoData
                          ? 'warning'
                          : 'neutral'
                    }
                    className="cursor-pointer transition hover:opacity-80"
                  >
                    {mode === 'cloud' ? (
                      isSyncing ? (
                        <RefreshCw className="h-3 w-3 animate-spin" />
                      ) : (
                        <Cloud className="h-3 w-3" />
                      )
                    ) : isDemoData ? (
                      <Sparkles className="h-3 w-3" />
                    ) : (
                      <CloudOff className="h-3 w-3" />
                    )}
                    {mode === 'cloud'
                      ? isSyncing
                        ? 'Syncing...'
                        : !isOnline
                          ? 'Offline (saved)'
                          : 'Synced'
                      : isDemoData
                        ? 'Demo Mode'
                        : 'Local'}
                  </Badge>
                </Link>
              )}
              {mode !== 'cloud' && !isOnline && <Badge variant="warning">{t.offline}</Badge>}
              <button
                type="button"
                onClick={() => setCommandOpen(true)}
                className="hidden h-8 cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-500 transition hover:bg-slate-100 md:inline-flex dark:border-slate-700/80 dark:bg-slate-800/60 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                <Search className="h-3.5 w-3.5" />
                <span>Search or jump...</span>
                <kbd className="rounded bg-white px-1 py-0.5 text-[10px] text-slate-400 shadow-2xs dark:bg-slate-900">
                  ⌘K
                </kbd>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {!authUser && health?.authConfigured && (
              <a href="/api/auth/google" className="mr-1 hidden sm:block">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 gap-1.5 border-slate-300 bg-white px-2.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-950"
                >
                  <GoogleIcon className="h-3.5 w-3.5" />
                  Sign in
                </Button>
              </a>
            )}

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

      {/* Mobile Bottom Navigation (4 + Center Quick Add) */}
      <nav
        aria-label="Mobile navigation"
        className="no-print fixed right-0 bottom-0 left-0 z-30 flex h-16 items-center justify-around border-t border-slate-200/80 bg-white/95 px-2 backdrop-blur-md lg:hidden dark:border-slate-800/80 dark:bg-slate-900/95"
      >
        {mobileLeftTabs.map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                cn(
                  'flex flex-1 flex-col items-center gap-1 rounded-lg py-1 text-[10px] font-medium transition',
                  isActive
                    ? 'text-teal-700 dark:text-teal-400'
                    : 'text-slate-500 dark:text-slate-400',
                )
              }
            >
              <Icon className="h-5 w-5" />
              <span>{item.to === '/' ? 'Home' : item.label}</span>
            </NavLink>
          )
        })}

        <div className="flex flex-1 justify-center">
          <button
            type="button"
            onClick={() => setQuickEntryOpen(true)}
            aria-label="Quick add transaction"
            className="-mt-6 flex h-13 w-13 cursor-pointer items-center justify-center rounded-full bg-teal-700 text-white shadow-lg ring-4 ring-white transition hover:bg-teal-600 active:scale-95 dark:bg-teal-600 dark:ring-slate-900"
          >
            <Plus className="h-6 w-6" />
          </button>
        </div>

        {mobileRightTabs.map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  'flex flex-1 flex-col items-center gap-1 rounded-lg py-1 text-[10px] font-medium transition',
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

        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="flex flex-1 cursor-pointer flex-col items-center gap-1 rounded-lg py-1 text-[10px] font-medium text-slate-500 dark:text-slate-400"
        >
          <Menu className="h-5 w-5" />
          <span>More</span>
        </button>
      </nav>

      <CommandPalette open={commandOpen} onClose={() => setCommandOpen(false)} />
      <QuickEntryModal open={quickEntryOpen} onClose={() => setQuickEntryOpen(false)} />
    </div>
  )
}
