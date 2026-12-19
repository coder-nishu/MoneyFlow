import {
  Cloud,
  Download,
  Lock,
  LogOut,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react'
import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { GoogleIcon } from '../components/GoogleIcon'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  Input,
  Label,
  Select,
} from '../components/ui'
import { exportTransactionsToCsv, parseBackupJson, serializeBackupJson } from '../lib/csv'
import { minorToInputString, parseAmountToMinor } from '../lib/money'
import { downloadTextFile, sha256Hex } from '../lib/utils'
import { useMoneyFlow } from '../store/MoneyFlowContext'
import type { LanguageCode, ThemeMode } from '../types/domain'

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export function SettingsPage() {
  const {
    dataset,
    mode,
    authUser,
    health,
    isDemoData,
    updatePreferences,
    upsertCategory,
    deleteCategory,
    loadSampleData,
    resetAllData,
    importFullDataset,
    recordBackupRun,
    signOut,
  } = useMoneyFlow()

  const jsonInputRef = useRef<HTMLInputElement>(null)
  const [newCatName, setNewCatName] = useState('')
  const [newCatKind, setNewCatKind] = useState<'expense' | 'income'>('expense')
  const [newCatEssential, setNewCatEssential] = useState(true)
  const [pinInput, setPinInput] = useState('')
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false)
  const [backingUpSheets, setBackingUpSheets] = useState(false)

  const handleExportJson = async () => {
    const content = serializeBackupJson(dataset)
    downloadTextFile(`moneyflow-backup-${new Date().toISOString().slice(0, 10)}.json`, content, 'application/json')
    await recordBackupRun({
      destination: 'json',
      status: 'success',
      recordCount: dataset.transactions.length + dataset.accounts.length + dataset.loans.length,
      startedAt: new Date().toISOString(),
      completedAt: new Date().toISOString(),
    })
    toast.success('JSON backup downloaded')
  }

  const handleRestoreJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const text = await file.text()
      const parsed = parseBackupJson(text)
      await importFullDataset(parsed)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Invalid backup file')
    }
    e.target.value = ''
  }

  const handleSheetsBackup = async () => {
    setBackingUpSheets(true)
    try {
      const res = await fetch('/api/backup/sheets', {
        method: 'POST',
        credentials: 'include',
      })
      const data = (await res.json()) as { ok?: boolean; url?: string; error?: string; recordCount?: number }
      if (!res.ok) {
        toast.error(data.error ?? 'Google Sheets backup failed')
        return
      }
      toast.success(`Backed up ${data.recordCount ?? 0} records to Google Sheets`)
      if (data.url) window.open(data.url, '_blank', 'noopener,noreferrer')
    } catch {
      toast.error('Could not reach backup API')
    } finally {
      setBackingUpSheets(false)
    }
  }

  const handleSetPin = async () => {
    if (pinInput.length < 4) {
      toast.error('PIN must be at least 4 digits')
      return
    }
    const hash = await sha256Hex(`mf_pin_v1:${pinInput}`)
    await updatePreferences({ privacyLockEnabled: true, privacyPinHash: hash })
    setPinInput('')
    toast.success('Privacy PIN lock enabled')
  }

  return (
    <div className="animate-fade-in space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Settings & Backup</h1>
        <p className="text-xs text-slate-500">
          Configure localization, salary schedule, categories, cloud authentication, backups, and privacy controls.
        </p>
      </div>

      {/* Cloud & Auth */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Cloud className="h-4 w-4 text-teal-600" />
            Account & Cloud Sync (Neon PostgreSQL + Google OAuth)
          </CardTitle>
          <Badge variant={mode === 'cloud' ? 'success' : 'neutral'}>
            {mode === 'cloud' ? 'Connected' : 'Local Mode'}
          </Badge>
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          {authUser ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-sm">{authUser.name}</p>
                <p className="text-slate-500">{authUser.email}</p>
              </div>
              <Button variant="outline" size="sm" onClick={() => void signOut()}>
                <LogOut className="h-3.5 w-3.5" /> Sign Out
              </Button>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-slate-600 dark:text-slate-400">
                {health?.authConfigured
                  ? 'Sign in with Google to synchronize securely with your Neon PostgreSQL database.'
                  : 'Running in Local IndexedDB Mode. All data is saved locally in your browser. To enable cloud sync & Google Sheets backup, deploy to Vercel and set the variables in .env.example.'}
              </p>
              {health?.authConfigured && (
                <a href="/api/auth/google" className="inline-block">
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-2 border-slate-300 bg-white font-semibold dark:border-slate-700 dark:bg-slate-950"
                  >
                    <GoogleIcon className="h-3.5 w-3.5" />
                    Continue with Google
                  </Button>
                </a>
              )}
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-[11px] text-slate-500 dark:border-slate-800">
            <span>Questions or privacy requests? Reach out anytime.</span>
            <div className="flex items-center gap-3">
              <Link to="/contact" className="font-medium text-teal-700 hover:underline dark:text-teal-400">
                Contact
              </Link>
              <Link to="/privacy" className="font-medium text-teal-700 hover:underline dark:text-teal-400">
                Privacy Policy
              </Link>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Localization & Preferences */}
      <Card>
        <CardHeader>
          <CardTitle>Localization & Appearance</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Label>Currency</Label>
            <Select
              value={dataset.preferences.currency}
              onChange={(e) => void updatePreferences({ currency: e.target.value })}
            >
              <option value="BDT">BDT (৳)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
              <option value="INR">INR (₹)</option>
            </Select>
          </div>
          <div>
            <Label>Language</Label>
            <Select
              value={dataset.preferences.language}
              onChange={(e) => void updatePreferences({ language: e.target.value as LanguageCode })}
            >
              <option value="en">English</option>
              <option value="bn">বাংলা (Bengali)</option>
            </Select>
          </div>
          <div>
            <Label>Timezone</Label>
            <Select
              value={dataset.preferences.timezone}
              onChange={(e) => void updatePreferences({ timezone: e.target.value })}
            >
              <option value="Asia/Dhaka">Asia/Dhaka (UTC+6)</option>
              <option value="UTC">UTC</option>
              <option value="Asia/Kolkata">Asia/Kolkata (UTC+5:30)</option>
              <option value="America/New_York">America/New_York</option>
              <option value="Europe/London">Europe/London</option>
            </Select>
          </div>
          <div>
            <Label>Theme</Label>
            <Select
              value={dataset.preferences.theme}
              onChange={(e) => void updatePreferences({ theme: e.target.value as ThemeMode })}
            >
              <option value="system">System</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Salary & Office Schedule */}
      <Card>
        <CardHeader>
          <CardTitle>Salary & Office Schedule</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <Label>Monthly Salary</Label>
              <Input
                inputMode="decimal"
                defaultValue={minorToInputString(dataset.preferences.salaryAmountMinor)}
                onBlur={(e) =>
                  void updatePreferences({ salaryAmountMinor: parseAmountToMinor(e.target.value) })
                }
              />
            </div>
            <div>
              <Label>Salary Day (1–31)</Label>
              <Input
                type="number"
                min={1}
                max={31}
                value={dataset.preferences.salaryDayOfMonth}
                onChange={(e) =>
                  void updatePreferences({
                    salaryDayOfMonth: Math.max(1, Math.min(31, Number(e.target.value) || 1)),
                  })
                }
              />
            </div>
            <div>
              <Label>Daily Office Transport</Label>
              <Input
                inputMode="decimal"
                defaultValue={minorToInputString(dataset.preferences.dailyTransportMinor)}
                onBlur={(e) =>
                  void updatePreferences({ dailyTransportMinor: parseAmountToMinor(e.target.value) })
                }
              />
            </div>
            <div>
              <Label>Daily Office Food</Label>
              <Input
                inputMode="decimal"
                defaultValue={minorToInputString(dataset.preferences.dailyFoodMinor)}
                onBlur={(e) =>
                  void updatePreferences({ dailyFoodMinor: parseAmountToMinor(e.target.value) })
                }
              />
            </div>
          </div>
          <div>
            <Label>Working Days</Label>
            <div className="mt-1 flex flex-wrap gap-2">
              {DAY_LABELS.map((label, day) => {
                const active = dataset.preferences.workingDays.includes(day)
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => {
                      const next = active
                        ? dataset.preferences.workingDays.filter((d) => d !== day)
                        : [...dataset.preferences.workingDays, day].sort()
                      void updatePreferences({ workingDays: next })
                    }}
                    className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium ${
                      active
                        ? 'border-teal-600 bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                        : 'border-slate-200 text-slate-500 dark:border-slate-700'
                    }`}
                  >
                    {label}
                  </button>
                )
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Categories */}
      <Card>
        <CardHeader>
          <CardTitle>Category Management ({dataset.categories.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              if (!newCatName.trim()) return
              await upsertCategory({
                name: newCatName.trim(),
                kind: newCatKind,
                icon: 'tag',
                color: newCatKind === 'income' ? '#059669' : '#0284c7',
                essential: newCatEssential,
                archived: false,
              })
              setNewCatName('')
              toast.success('Category added')
            }}
            className="flex flex-wrap items-center gap-2"
          >
            <Input
              className="w-48"
              placeholder="New category name"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
            />
            <Select
              className="w-32"
              value={newCatKind}
              onChange={(e) => setNewCatKind(e.target.value as 'expense' | 'income')}
            >
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </Select>
            <label className="flex cursor-pointer items-center gap-1.5 text-xs">
              <input
                type="checkbox"
                checked={newCatEssential}
                onChange={(e) => setNewCatEssential(e.target.checked)}
              />
              Essential
            </label>
            <Button type="submit" size="sm">
              <Plus className="h-3.5 w-3.5" /> Add
            </Button>
          </form>

          <div className="flex flex-wrap gap-2">
            {dataset.categories.map((c) => (
              <span
                key={c.id}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1 text-xs dark:border-slate-700"
              >
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: c.color }} />
                {c.name}
                <button
                  type="button"
                  onClick={() => void deleteCategory(c.id)}
                  className="ml-1 cursor-pointer text-slate-400 hover:text-rose-500"
                  aria-label={`Delete ${c.name}`}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Backup & Restore */}
      <Card>
        <CardHeader>
          <CardTitle>Backup & Restore</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => void handleExportJson()}>
              <Download className="h-3.5 w-3.5" /> Export JSON Backup
            </Button>
            <input ref={jsonInputRef} type="file" accept=".json" className="hidden" onChange={handleRestoreJson} />
            <Button variant="outline" size="sm" onClick={() => jsonInputRef.current?.click()}>
              <Upload className="h-3.5 w-3.5" /> Restore JSON Backup
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                downloadTextFile(
                  `moneyflow-transactions-${new Date().toISOString().slice(0, 10)}.csv`,
                  exportTransactionsToCsv(dataset.transactions, dataset.accounts, dataset.categories),
                  'text/csv;charset=utf-8',
                )
              }
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </Button>
            {health?.sheetsConfigured && authUser && (
              <>
                <a href="/api/auth/google?sheets=1">
                  <Button variant="outline" size="sm">Authorize Google Sheets</Button>
                </a>
                <Button size="sm" disabled={backingUpSheets} onClick={() => void handleSheetsBackup()}>
                  {backingUpSheets ? 'Backing up...' : 'Backup to Google Sheets'}
                </Button>
              </>
            )}
          </div>
          {dataset.backupRuns.length > 0 && (
            <div className="space-y-1 text-xs text-slate-500">
              <p className="font-semibold">Recent Backups</p>
              {dataset.backupRuns.slice(0, 4).map((b) => (
                <div key={b.id} className="flex justify-between">
                  <span className="capitalize">
                    {b.destination.replace('_', ' ')} ({b.recordCount} records)
                  </span>
                  <span>
                    {b.status} · {b.startedAt.slice(0, 10)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Privacy Lock */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-teal-600" />
            App Privacy PIN Lock
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-2">
          <Input
            type="password"
            inputMode="numeric"
            placeholder="4–6 digit PIN"
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value)}
            className="w-40"
          />
          <Button size="sm" onClick={() => void handleSetPin()}>
            {dataset.preferences.privacyLockEnabled ? 'Update PIN' : 'Enable PIN Lock'}
          </Button>
          {dataset.preferences.privacyLockEnabled && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => void updatePreferences({ privacyLockEnabled: false, privacyPinHash: null })}
            >
              Disable Lock
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Demo & Danger Zone */}
      <Card className="border-rose-200 dark:border-rose-900/50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Workspace Data
            {isDemoData && <Badge variant="warning">Demo Active</Badge>}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => void loadSampleData()}>
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            {isDemoData ? 'Reload Sample Demo Data' : 'Load Sample Demo Data'}
          </Button>
          <Button variant="danger" size="sm" onClick={() => setResetConfirmOpen(true)}>
            <Trash2 className="h-3.5 w-3.5" />
            {isDemoData ? 'Clear Demo & Start Fresh' : 'Clear All Data'}
          </Button>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={resetConfirmOpen}
        onClose={() => setResetConfirmOpen(false)}
        onConfirm={() => void resetAllData()}
        title="Clear All Data"
        message="This permanently wipes all local accounts, transactions, loans, budgets, goals, and rules. Export a JSON backup first if needed."
        confirmLabel="Wipe Everything"
        danger
      />
    </div>
  )
}
