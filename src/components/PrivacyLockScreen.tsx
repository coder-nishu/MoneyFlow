import { Lock } from 'lucide-react'
import { useState } from 'react'
import { sha256Hex } from '../lib/utils'
import { useMoneyFlow } from '../store/MoneyFlowContext'
import { Button, Input } from './ui'

export function PrivacyLockScreen() {
  const { dataset, unlockApp } = useMoneyFlow()
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!dataset.preferences.privacyPinHash) {
      unlockApp()
      return
    }
    const hashed = await sha256Hex(`mf_pin_v1:${pin}`)
    if (hashed === dataset.preferences.privacyPinHash) {
      setError('')
      setPin('')
      unlockApp()
    } else {
      setError('Incorrect PIN. Please try again.')
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 dark:bg-slate-950">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-xs rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
          <Lock className="h-5 w-5" />
        </div>
        <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-100">MoneyFlow Locked</h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Enter your privacy PIN to view your finances.
        </p>
        <Input
          type="password"
          inputMode="numeric"
          autoFocus
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          placeholder="••••"
          className="mt-5 text-center text-lg tracking-[0.4em]"
        />
        {error && <p className="mt-2 text-xs text-rose-600 dark:text-rose-400">{error}</p>}
        <Button type="submit" className="mt-4 w-full">
          Unlock
        </Button>
      </form>
    </div>
  )
}
