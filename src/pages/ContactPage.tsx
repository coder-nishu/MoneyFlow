import { ArrowLeft, Check, Copy, Mail, MessageSquare, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button, Input, Label, Select, Textarea } from '../components/ui'

const SUPPORT_EMAIL = 'nishatkh1582@gmail.com'

const TOPICS = [
  'General Question',
  'Bug Report / Issue',
  'Feature Request / Feedback',
  'Google Sign-In / Sync Help',
  'Privacy or Data Deletion Request',
]

export function ContactPage() {
  const [copied, setCopied] = useState(false)
  const [topic, setTopic] = useState(TOPICS[0])
  const [name, setName] = useState('')
  const [message, setMessage] = useState('')

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(SUPPORT_EMAIL)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard API unavailable in older contexts — mailto link remains available
    }
  }

  const handleCompose = (e: React.FormEvent) => {
    e.preventDefault()
    const subject = `[MoneyFlow] ${topic}${name.trim() ? ` — ${name.trim()}` : ''}`
    const bodyLines = [
      name.trim() ? `Name: ${name.trim()}` : null,
      `Topic: ${topic}`,
      '',
      message.trim() || '(Write your message here)',
    ].filter((line): line is string => line !== null)
    const mailtoUrl = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(bodyLines.join('\n'))}`
    window.location.href = mailtoUrl
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Public Top Bar */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-700 text-sm font-bold text-white dark:bg-teal-600">
              ৳
            </div>
            <span className="text-base font-bold tracking-tight">MoneyFlow</span>
          </Link>
          <div className="flex items-center gap-2">
            <Link
              to="/privacy"
              className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Privacy Policy
            </Link>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to App
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
        <div className="mb-8 space-y-3">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-xs font-medium text-teal-800 dark:bg-teal-950/60 dark:text-teal-300">
            <MessageSquare className="h-3.5 w-3.5" />
            Support &amp; Contact
          </div>
          <h1 className="text-3xl font-bold tracking-tight">Contact MoneyFlow</h1>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Have a question, found a bug, want to suggest a feature, or need help with your account
            or data deletion? Reach out directly by email.
          </p>
        </div>

        {/* Direct Email Card */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-teal-200 bg-teal-50/60 p-5 dark:border-teal-900/60 dark:bg-teal-950/25">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white dark:bg-teal-600">
              <Mail className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-teal-800 dark:text-teal-300">Direct Email</p>
              <a
                href={`mailto:${SUPPORT_EMAIL}`}
                className="text-base font-bold text-slate-900 hover:underline dark:text-slate-50"
              >
                {SUPPORT_EMAIL}
              </a>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => void handleCopy()}>
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied!' : 'Copy Email'}
            </Button>
            <a href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('[MoneyFlow] Question')}`}>
              <Button size="sm">
                <Mail className="h-3.5 w-3.5" />
                Send Email
              </Button>
            </a>
          </div>
        </div>

        {/* Quick Email Composer */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Quick Message Composer
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            This opens your default email app with your message pre-filled to{' '}
            <strong>{SUPPORT_EMAIL}</strong>.
          </p>

          <form onSubmit={handleCompose} className="mt-5 space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="contact-topic">Topic</Label>
                <Select
                  id="contact-topic"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                >
                  {TOPICS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="contact-name">Your Name (optional)</Label>
                <Input
                  id="contact-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Rafiq"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="contact-message">Message</Label>
              <Textarea
                id="contact-message"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Tell me what happened or what you'd like to ask..."
                className="min-h-[120px]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <p className="text-[11px] text-slate-400">
                Please never include passwords or secret codes in your email.
              </p>
              <Button type="submit">
                <Mail className="h-4 w-4" />
                Open in Email App
              </Button>
            </div>
          </form>
        </div>

        {/* Helpful Info Footer */}
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900">
            <p className="font-semibold text-slate-900 dark:text-slate-100">Privacy &amp; Data Requests</p>
            <p className="mt-1 text-slate-500 dark:text-slate-400">
              Select <em>Privacy or Data Deletion Request</em> above if you want your cloud records
              removed from MoneyFlow.
            </p>
            <Link
              to="/privacy"
              className="mt-2 inline-flex items-center gap-1 font-medium text-teal-700 hover:underline dark:text-teal-400"
            >
              <ShieldCheck className="h-3.5 w-3.5" /> Read Privacy Policy
            </Link>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900">
            <p className="font-semibold text-slate-900 dark:text-slate-100">Quick Troubleshooting</p>
            <p className="mt-1 text-slate-500 dark:text-slate-400">
              If a Google Sign-In or sync error appears, include a quick screenshot or the message
              shown on screen so it can be fixed faster.
            </p>
          </div>
        </div>
      </main>
    </div>
  )
}
