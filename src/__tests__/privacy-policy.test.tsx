import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { ContactPage } from '../pages/ContactPage'
import { PrivacyPolicyPage } from '../pages/PrivacyPolicyPage'

describe('Public Privacy Policy (/privacy) & Contact (/contact) pages', () => {
  it('renders Privacy Policy unauthenticated without requiring app bootstrap or sign-in', () => {
    render(
      <MemoryRouter initialEntries={['/privacy']}>
        <Routes>
          <Route path="/privacy" element={<PrivacyPolicyPage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading', { name: /MoneyFlow Privacy Policy/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Data We Collect/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Google Sign-In/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Retention/i })).toBeInTheDocument()
    expect(screen.getAllByText(/nishatkh1582@gmail\.com/i).length).toBeGreaterThan(0)
    expect(screen.getByRole('link', { name: /Back to App/i })).toHaveAttribute('href', '/')
  })

  it('renders Contact page unauthenticated with direct email and composer', () => {
    render(
      <MemoryRouter initialEntries={['/contact']}>
        <Routes>
          <Route path="/contact" element={<ContactPage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading', { name: /Contact MoneyFlow/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /nishatkh1582@gmail\.com/i })).toHaveAttribute(
      'href',
      'mailto:nishatkh1582@gmail.com',
    )
    expect(screen.getByRole('button', { name: /Open in Email App/i })).toBeInTheDocument()
  })
})
