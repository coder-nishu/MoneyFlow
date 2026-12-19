import { expect, test } from '@playwright/test'

test.describe('MoneyFlow E2E Smoke Flow', () => {
  test('loads sample dataset, creates quick expense via natural language, and navigates modules', async ({
    page,
  }) => {
    await page.goto('/')
    await page.getByRole('link', { name: /Start Onboarding Wizard/i }).click()
    await page.getByRole('button', { name: /Explore with Sample Data/i }).click()

    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
    await expect(page.getByText(/Safe to Spend Today/i)).toBeVisible()

    // Open Quick Entry with keyboard shortcut N
    await page.keyboard.press('n')
    await page.getByPlaceholder(/Lunch 150 cash/i).fill('Lunch 150 cash')
    await page.getByRole('button', { name: /Confirm & Save/i }).click()

    // Navigate to Transactions and verify
    await page.getByRole('link', { name: 'Transactions' }).first().click()
    await expect(page.getByText('Lunch')).toBeVisible()

    // Navigate to Loans, Budgets, Forecast, Reports, Settings
    for (const label of ['Loans', 'Budgets', 'Savings', 'Forecast', 'Reports', 'Settings']) {
      await page.getByRole('link', { name: label }).first().click()
      await expect(page.locator('h1')).toBeVisible()
    }
  })
})
