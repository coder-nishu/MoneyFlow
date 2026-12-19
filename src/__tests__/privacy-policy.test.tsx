import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { PrivacyPolicyPage } from '../pages/PrivacyPolicyPage'

describe('Public Privacy Policy page (/privacy)', () => {
  it('renders unauthenticated without requiring app bootstrap or sign-in', () => {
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
    expect(screen.getByRole('link', { name: /Back to App/i })).toHaveAttribute('href', '/')
  })
})
