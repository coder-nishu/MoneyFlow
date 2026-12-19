import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QuickEntryModal } from '../components/QuickEntryModal'
import { clearUserData, db } from '../lib/db'
import { LOCAL_USER_ID } from '../lib/defaults'
import { computeAccountBalances } from '../lib/ledger'
import { MoneyFlowProvider, useMoneyFlow } from '../store/MoneyFlowContext'

// Mock fetch so /api/health returns local-only cleanly in jsdom
beforeEach(async () => {
  await clearUserData(LOCAL_USER_ID)
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify({ mode: 'local-only' }), { status: 200, headers: { 'Content-Type': 'application/json' } })),
  )
})

function Harness() {
  const { ready, quickEntryOpen, setQuickEntryOpen, accountBalances, dataset } = useMoneyFlow()
  if (!ready) return <div>Loading...</div>
  const firstAcc = dataset.accounts[0]
  const bal = firstAcc ? (accountBalances.get(firstAcc.id) ?? 0) : null
  return (
    <div>
      <button type="button" onClick={() => setQuickEntryOpen(true)}>
        Open Quick Add
      </button>
      <div data-testid="tx-count">{dataset.transactions.length}</div>
      <div data-testid="acc-count">{dataset.accounts.length}</div>
      <div data-testid="first-balance">{bal === null ? 'none' : bal}</div>
      <QuickEntryModal open={quickEntryOpen} onClose={() => setQuickEntryOpen(false)} />
    </div>
  )
}

function renderHarness() {
  return render(
    <MemoryRouter>
      <MoneyFlowProvider>
        <Harness />
      </MoneyFlowProvider>
    </MemoryRouter>,
  )
}

describe('Real-user transaction flow QA', () => {
  it('handles 0 accounts inline, creates Cash Wallet, and saves Smart Text Entry', async () => {
    renderHarness()
    await waitFor(() => expect(screen.getByText('Open Quick Add')).toBeInTheDocument())

    fireEvent.click(screen.getByText('Open Quick Add'))
    expect(screen.getByText(/No accounts found/i)).toBeInTheDocument()

    // One-click create account right inside the modal
    fireEvent.click(screen.getByRole('button', { name: /Create Cash Wallet/i }))
    await waitFor(() => expect(screen.getByTestId('acc-count').textContent).toBe('1'))

    // Save natural language transaction
    const input = screen.getByPlaceholderText(/Lunch 150 cash/i)
    fireEvent.change(input, { target: { value: 'Lunch 150 cash' } })
    fireEvent.click(screen.getByRole('button', { name: /Confirm & Save/i }))

    await waitFor(() => expect(screen.getByTestId('tx-count').textContent).toBe('1'))
    expect(screen.getByTestId('first-balance').textContent).toBe('-15000')

    // Confirm persisted inside IndexedDB
    const txs = await db.transactions.where('userId').equals(LOCAL_USER_ID).toArray()
    expect(txs.length).toBe(1)
    expect(txs[0].amountMinor).toBe(15000)
    expect(txs[0].payee).toBe('Lunch')
  })

  it('validates Detailed Form errors and saves expense + income accurately', async () => {
    renderHarness()
    await waitFor(() => expect(screen.getByText('Open Quick Add')).toBeInTheDocument())

    fireEvent.click(screen.getByText('Open Quick Add'))
    fireEvent.click(screen.getByRole('button', { name: /Create Cash Wallet/i }))
    await waitFor(() => expect(screen.getByTestId('acc-count').textContent).toBe('1'))

    // Switch to Detailed Form
    fireEvent.click(screen.getByRole('button', { name: /Detailed Form/i }))

    // Empty amount shows clear inline error alert
    fireEvent.click(screen.getByRole('button', { name: /Add Transaction/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/greater than zero/i)
    expect(screen.getByTestId('tx-count').textContent).toBe('0')

    // Save valid Expense: 200
    fireEvent.change(screen.getByLabelText(/Amount/i), { target: { value: '200' } })
    fireEvent.change(screen.getByLabelText(/Payee/i), { target: { value: 'Rickshaw' } })
    fireEvent.click(screen.getByRole('button', { name: /Add Transaction/i }))

    await waitFor(() => expect(screen.getByTestId('tx-count').textContent).toBe('1'))
    expect(screen.getByTestId('first-balance').textContent).toBe('-20000')

    // Save valid Income: 1000
    fireEvent.click(screen.getByText('Open Quick Add'))
    fireEvent.click(screen.getByRole('button', { name: /Detailed Form/i }))
    fireEvent.change(screen.getByLabelText(/Type/i), { target: { value: 'income' } })
    fireEvent.change(screen.getByLabelText(/Amount/i), { target: { value: '1000' } })
    fireEvent.change(screen.getByLabelText(/Payee/i), { target: { value: 'Bonus' } })
    fireEvent.click(screen.getByRole('button', { name: /Add Transaction/i }))

    await waitFor(() => expect(screen.getByTestId('tx-count').textContent).toBe('2'))
    expect(screen.getByTestId('first-balance').textContent).toBe('80000')

    // Cross-check balanced ledger directly from IndexedDB
    const accs = await db.accounts.where('userId').equals(LOCAL_USER_ID).toArray()
    const entries = await db.ledgerEntries.where('userId').equals(LOCAL_USER_ID).toArray()
    const balances = computeAccountBalances(accs, entries)
    expect(balances.get(accs[0].id)).toBe(80000)
  })
})
