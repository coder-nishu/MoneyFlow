import { ArrowLeft, AlertTriangle, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'

const SECTIONS = [
  { id: 'overview', label: 'Overview' },
  { id: 'data-collected', label: 'Data We Collect' },
  { id: 'google-data', label: 'Google Sign-In & Sheets' },
  { id: 'how-we-use', label: 'How Data Is Used' },
  { id: 'storage-security', label: 'Storage & Security' },
  { id: 'third-parties', label: 'Service Providers' },
  { id: 'retention-deletion', label: 'Retention & Deletion' },
  { id: 'your-choices', label: 'Your Controls & Rights' },
  { id: 'review-flags', label: 'Draft Items for Review' },
]

export function PrivacyPolicyPage() {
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
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to App
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
        {/* Title */}
        <div className="mb-8 space-y-3">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-xs font-medium text-teal-800 dark:bg-teal-950/60 dark:text-teal-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            Public Privacy Policy
          </div>
          <h1 className="text-3xl font-bold tracking-tight">MoneyFlow Privacy Policy</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Last Updated: December 19, 2026
          </p>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            This Privacy Policy describes how <strong>MoneyFlow</strong> collects, stores, uses, and
            protects information when you use the web application at{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs dark:bg-slate-800">
              https://moneyflow-nishat.vercel.app
            </code>{' '}
            in either Local Mode (no sign-in) or Cloud Sync Mode (signed in with Google).
          </p>
        </div>

        {/* Draft Review Banner */}
        <div
          id="review-flags"
          className="mb-8 rounded-xl border border-amber-300 bg-amber-50/80 p-4 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200"
        >
          <div className="mb-2 flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
            Draft Notice — Confirm These Unknowns Before Publishing to Google OAuth
          </div>
          <ul className="list-disc space-y-1 pl-5 leading-relaxed">
            <li>
              <strong>Operator / Owner Name:</strong> Replace{' '}
              <code>[CONFIRM FULL NAME OR ORGANIZATION]</code> below if you want a formal legal name
              listed. Support email is set to <code>nishatkh1582@gmail.com</code>.
            </li>
            <li>
              <strong>Data Retention Policy:</strong> Define how long cloud database records and
              server logs are kept while inactive and after a deletion request.
            </li>
            <li>
              <strong>Cloud Account Deletion:</strong> The app currently provides{' '}
              <em>Clear All Data</em> for local browser storage only; confirm how users request full
              deletion of their cloud database records (or add a server-side deletion endpoint).
            </li>
            <li>
              <strong>OAuth Token Encryption:</strong> In the current code, Google OAuth{' '}
              <code>access_token</code> and <code>refresh_token</code> are stored in PostgreSQL
              without application-level encryption. Confirm whether to add encryption before opening
              publicly.
            </li>
            <li>
              <strong>Sub-processor Details & Jurisdiction:</strong> Confirm your Neon/Vercel
              hosting regions, applicable privacy laws, and minimum user age policy.
            </li>
          </ul>
        </div>

        {/* Quick Navigation */}
        <nav
          aria-label="Privacy policy sections"
          className="mb-8 flex flex-wrap gap-2 border-y border-slate-200 py-3 dark:border-slate-800"
        >
          {SECTIONS.map((s) => (
            <a
              key={s.id}
              href={`#${s.id}`}
              className="rounded-md bg-white px-2.5 py-1 text-xs font-medium text-slate-600 ring-1 ring-slate-200 transition hover:text-teal-700 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-800 dark:hover:text-teal-300"
            >
              {s.label}
            </a>
          ))}
        </nav>

        {/* Sections */}
        <div className="space-y-8 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          <section id="overview" className="space-y-2">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              1. Overview & Operating Modes
            </h2>
            <p>
              MoneyFlow is a personal finance tracker designed for individual budgeting, expense
              tracking, recurring income/expenses, lending/borrowing records, savings goals, and
              cash-flow forecasting. MoneyFlow supports two operating modes:
            </p>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                <strong>Local Mode (no sign-in required):</strong> Your data is stored only inside
                your browser&apos;s IndexedDB database (<code>moneyflow_db_v1</code>). Financial
                records are not sent to the cloud server.
              </li>
              <li>
                <strong>Cloud Sync Mode (optional Google Sign-In):</strong> Your data is stored in a
                PostgreSQL database (Neon) linked to your user account, with browser IndexedDB used
                as an offline cache and sync queue so the app keeps working without an internet
                connection.
              </li>
            </ul>
            <p>
              MoneyFlow does not include third-party advertising networks, behavioral tracking
              pixels, or third-party analytics scripts in the application code audited for this
              policy.
            </p>
          </section>

          <section id="data-collected" className="space-y-3">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              2. Data We Collect
            </h2>
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Category</th>
                    <th className="px-4 py-2.5 font-semibold">Specific Data</th>
                    <th className="px-4 py-2.5 font-semibold">Where Stored</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  <tr>
                    <td className="px-4 py-2.5 font-medium">Account Profile (Google Sign-In)</td>
                    <td className="px-4 py-2.5">
                      Google user ID (<code>sub</code>), email address, display name, and profile
                      picture URL
                    </td>
                    <td className="px-4 py-2.5">PostgreSQL (<code>users</code>, <code>auth_accounts</code>)</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-medium">Authentication & Sessions</td>
                    <td className="px-4 py-2.5">
                      OAuth access token, optional refresh token, granted scope, expiration time,
                      and SHA-256 hashed session token (30-day cookie)
                    </td>
                    <td className="px-4 py-2.5">
                      PostgreSQL (<code>auth_accounts</code>, <code>auth_sessions</code>) &amp;
                      HttpOnly cookies (<code>mf_session</code>, <code>mf_oauth_state</code>)
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-medium">Financial Records You Enter</td>
                    <td className="px-4 py-2.5">
                      Accounts/wallets (name, type, opening balance, optional institution/last 4
                      digits), categories, transactions &amp; ledger entries (amounts, fees,
                      interest, dates, payees, notes, tags, splits), recurring rules, calendar
                      exceptions, budgets, savings goals &amp; allocations
                    </td>
                    <td className="px-4 py-2.5">Browser IndexedDB; synced to PostgreSQL when signed in</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-medium">People & Loans Contacts</td>
                    <td className="px-4 py-2.5">
                      Contact names, optional phone numbers, emails, relationships, notes, loan
                      amounts, due dates, and repayment history entered manually by you
                    </td>
                    <td className="px-4 py-2.5">Browser IndexedDB; synced to PostgreSQL when signed in</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-medium">Preferences & Optional PIN</td>
                    <td className="px-4 py-2.5">
                      Currency, language, timezone, theme, working days, salary settings, balance
                      visibility toggle, optional Google Spreadsheet ID, and SHA-256 hashed local
                      PIN (if enabled)
                    </td>
                    <td className="px-4 py-2.5">Browser IndexedDB; synced to PostgreSQL when signed in</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-medium">Receipt References</td>
                    <td className="px-4 py-2.5">
                      Optional text filename/reference stored with a transaction (the app does not
                      upload receipt image binaries to cloud object storage in this version)
                    </td>
                    <td className="px-4 py-2.5">Browser IndexedDB only for client-side metadata</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-medium">Operational Logs</td>
                    <td className="px-4 py-2.5">
                      Sync batch audit logs (<code>sync.batch</code> counts &amp; timestamps),
                      backup run status/timestamps/record counts, and short-lived in-memory IP rate
                      limit counters on sync requests
                    </td>
                    <td className="px-4 py-2.5">
                      PostgreSQL (<code>audit_logs</code>, <code>backup_runs</code>) &amp;
                      serverless runtime memory
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section id="google-data" className="space-y-3">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              3. Google Sign-In &amp; Optional Google Sheets Backup
            </h2>
            <p>
              MoneyFlow requests Google OAuth permissions only when you choose to sign in or enable
              optional backup:
            </p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong>Sign-In Scopes (<code>openid</code>, <code>email</code>, <code>profile</code>):</strong>{' '}
                Used solely to verify your identity, create or locate your MoneyFlow account,
                display your name/avatar/email inside the app, and isolate your data from other
                users.
              </li>
              <li>
                <strong>Optional Google Sheets Backup Scope (<code>https://www.googleapis.com/auth/drive.file</code>):</strong>{' '}
                Requested only if you explicitly click <em>Authorize Google Sheets</em> in Settings.
                This scope is used strictly for one-way creation and updating of your own{' '}
                <em>MoneyFlow Backup</em> spreadsheet in Google Drive (tabs: <code>Accounts</code>,{' '}
                <code>Transactions</code>, <code>Loans</code>, <code>Budgets</code>,{' '}
                <code>SavingsGoals</code>, <code>RecurringRules</code>) when you trigger a backup.
                MoneyFlow does not read or modify other files in your Google Drive, and Google
                Sheets backup is not required to use the app.
              </li>
            </ul>
            <p>
              MoneyFlow&apos;s use and transfer of information received from Google APIs will adhere
              to the{' '}
              <a
                href="https://developers.google.com/terms/api-services-user-data-policy"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-teal-700 underline hover:text-teal-600 dark:text-teal-400"
              >
                Google API Services User Data Policy
              </a>
              , including the Limited Use requirements: Google user data is used only to provide or
              improve user-facing MoneyFlow features requested by you, is not sold, and is not used
              for advertising or unrelated AI model training.
            </p>
            <p>
              You can revoke MoneyFlow&apos;s access to your Google account at any time from your{' '}
              <a
                href="https://myaccount.google.com/permissions"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-teal-700 underline hover:text-teal-600 dark:text-teal-400"
              >
                Google Account Third-Party Access settings
              </a>
              .
            </p>
          </section>

          <section id="how-we-use" className="space-y-2">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              4. How Your Data Is Used
            </h2>
            <ul className="list-disc space-y-1 pl-5">
              <li>Authenticating your account and protecting access to your financial records.</li>
              <li>
                Calculating balances, reports, budgets, recurring entries, loan tracking, savings
                progress, forecasts, and deterministic in-app insights locally without paid AI APIs.
              </li>
              <li>Synchronizing your records across devices when Cloud Sync Mode is enabled.</li>
              <li>
                Exporting backups to JSON, CSV, or your own Google Sheet when explicitly requested.
              </li>
              <li>Preventing abuse and tracking sync/backup reliability.</li>
            </ul>
          </section>

          <section id="storage-security" className="space-y-2">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              5. Storage, Cookies &amp; Security Measures
            </h2>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong>Session &amp; CSRF Protection:</strong> Login uses a short-lived{' '}
                <code>HttpOnly</code> OAuth state cookie (<code>mf_oauth_state</code>, 10 minutes).
                Active sessions use an <code>HttpOnly</code>, <code>SameSite=Lax</code> cookie (
                <code>mf_session</code>, 30 days, marked <code>Secure</code> in production). Session
                tokens are stored in PostgreSQL as peppered SHA-256 hashes, not raw tokens.
              </li>
              <li>
                <strong>User-Level Isolation:</strong> Server API endpoints derive the user ID
                solely from the validated server session cookie and scope queries to that user.
                Inputs are validated with Zod before database writes.
              </li>
              <li>
                <strong>Browser &amp; Offline Isolation:</strong> Local IndexedDB data is scoped by
                user ID and cleared from the browser on sign-out. The PWA service worker caches only
                static application shell files and never caches <code>/api/*</code> responses.
              </li>
              <li>
                <strong>Security Headers:</strong> Responses include{' '}
                <code>X-Content-Type-Options: nosniff</code>, <code>X-Frame-Options: DENY</code>,{' '}
                <code>Referrer-Policy: strict-origin-when-cross-origin</code>, and a restrictive{' '}
                <code>Permissions-Policy</code>.
              </li>
              <li>
                <strong>Note on OAuth Token Storage (Review Flag):</strong> Google OAuth{' '}
                <code>access_token</code> and <code>refresh_token</code> values stored in{' '}
                <code>auth_accounts</code> are currently not encrypted at the application layer
                beyond database transport (TLS) and provider-managed storage protections.
              </li>
              <li>
                <strong>Optional PIN Lock:</strong> When enabled, the local PIN is hashed with
                SHA-256 and a static prefix (<code>mf_pin_v1:</code>) for convenient screen privacy
                on your device; it is not a replacement for device security or account authentication.
              </li>
            </ul>
          </section>

          <section id="third-parties" className="space-y-2">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              6. Service Providers (Sub-processors)
            </h2>
            <p>
              MoneyFlow relies on the following infrastructure providers to operate Cloud Sync Mode
              and optional Google integrations:
            </p>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                <strong>Vercel:</strong> Web hosting and serverless API execution.{' '}
                <span className="text-amber-700 dark:text-amber-300">
                  [CONFIRM REGION / DPA DETAILS]
                </span>
              </li>
              <li>
                <strong>Neon (PostgreSQL):</strong> Managed serverless database storing cloud
                account and financial records.{' '}
                <span className="text-amber-700 dark:text-amber-300">
                  [CONFIRM REGION / DPA DETAILS]
                </span>
              </li>
              <li>
                <strong>Google LLC:</strong> Google OAuth 2.0 authentication and optional Google
                Sheets API backup when explicitly enabled by the user.
              </li>
            </ul>
            <p>MoneyFlow does not sell or rent personal or financial data to third parties.</p>
          </section>

          <section id="retention-deletion" className="space-y-2">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              7. Data Retention &amp; Deletion
            </h2>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong>Local Data:</strong> Data in Local Mode stays in your browser&apos;s
                IndexedDB until you sign out (which clears that signed-in user&apos;s local store),
                click <em>Clear All Data</em> in Settings, or clear your browser site data.
              </li>
              <li>
                <strong>Cloud Data:</strong> Records remain in PostgreSQL while your account is
                active.{' '}
                <span className="text-amber-700 dark:text-amber-300">
                  [CONFIRM: Exact retention period for inactive accounts and deleted records]
                </span>
              </li>
              <li>
                <strong>Deleting Your Account / Cloud Data:</strong> In the current version,{' '}
                <em>Clear All Data</em> in Settings clears <strong>local browser data only</strong>.
                It does not yet automatically delete your cloud PostgreSQL records. To request full
                deletion of your cloud account and associated data, contact{' '}
                <a
                  href="mailto:nishatkh1582@gmail.com?subject=%5BMoneyFlow%5D%20Data%20Deletion%20Request"
                  className="font-medium text-teal-700 underline hover:text-teal-600 dark:text-teal-400"
                >
                  nishatkh1582@gmail.com
                </a>{' '}
                (or via the{' '}
                <Link to="/contact" className="font-medium text-teal-700 underline dark:text-teal-400">
                  Contact page
                </Link>
                )
                .
              </li>
              <li>
                <strong>Google Sheets Copies:</strong> Spreadsheets exported to your Google Drive
                are controlled by your Google account and must be deleted directly in Google Drive
                if you no longer want them.
              </li>
              <li>
                <strong>Session Cleanup:</strong> Clicking <em>Sign Out</em> deletes the active
                session record from <code>auth_sessions</code> and clears the session cookie.
              </li>
            </ul>
          </section>

          <section id="your-choices" className="space-y-2">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              8. Your Controls, Children&apos;s Privacy &amp; Policy Updates
            </h2>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                <strong>Export &amp; Portability:</strong> Export your data anytime in JSON or CSV
                format from Settings, or optionally back it up to your own Google Sheet.
              </li>
              <li>
                <strong>Revoke Google Access:</strong> Disconnect anytime via your Google Account
                security settings.
              </li>
              <li>
                <strong>Children&apos;s Privacy:</strong>{' '}
                <span className="text-amber-700 dark:text-amber-300">
                  [CONFIRM minimum age statement, e.g., not intended for children under 13/16]
                </span>
              </li>
              <li>
                <strong>Policy Changes:</strong> Material changes to this policy will be posted on
                this page with an updated effective date.
              </li>
            </ul>
          </section>

          <section id="contact" className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              9. Contact Information
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Operator / Controller:{' '}
              <span className="font-medium text-amber-700 dark:text-amber-300">
                [CONFIRM FULL NAME OR ORGANIZATION]
              </span>
              <br />
              Privacy &amp; Data Deletion Contact:{' '}
              <a
                href="mailto:nishatkh1582@gmail.com"
                className="font-medium text-teal-700 underline hover:text-teal-600 dark:text-teal-400"
              >
                nishatkh1582@gmail.com
              </a>{' '}
              (or via the{' '}
              <Link to="/contact" className="font-medium text-teal-700 underline dark:text-teal-400">
                Contact page
              </Link>
              )
              <br />
              Governing Law / Jurisdiction:{' '}
              <span className="font-medium text-amber-700 dark:text-amber-300">
                [CONFIRM COUNTRY / JURISDICTION]
              </span>
            </p>
          </section>
        </div>
      </main>
    </div>
  )
}
