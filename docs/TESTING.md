# MoneyFlow — Testing Strategy

## Automated Test Suite (Vitest)
Run with:
```bash
npm test
```

Coverage includes (`src/__tests__/`):
- `money.test.ts` — Poisha minor-unit parsing, formatting (BDT ৳, Bengali digits), rounding safety.
- `ledger.test.ts` — Balanced double-entry entries across all 9 transaction types, transfers with separate fees, loan principal isolation, interest/write-offs, account balance derivation, net worth calculation.
- `nlp.test.ts` — Natural language expense/income parsing (English & Bengali numerals, wallets, categories, ambiguous inputs).
- `recurrence.test.ts` — Mon–Fri office day calculation across 28/29/30/31-day months & leap years, holidays/sick leave/WFH/overrides, salary recurrence, idempotent catch-up generation (zero duplicates), pause/resume.
- `forecasting.test.ts` — Safe-to-spend, days until payday, unconfirmed salary/loan exclusion, cash shortage detection, purchase affordability calculator.
- `budgets-savings.test.ts` — Overall/category/weekly budgets, rollover, utilization & overspending alerts, savings goal progress without double-counting expenses.
- `sync-security.test.ts` — IndexedDB persistence (`fake-indexeddb`), idempotency key deduplication, sync queue flush/conflict handling, cross-user isolation, backup export/restore validation.

## End-to-End Tests (Playwright)
An E2E specification is provided in `e2e/moneyflow.spec.ts`. Install Playwright browsers (`npx playwright install`) and run `npm run test:e2e` against a running dev/preview server.

## Verification Checklist
- `npm run lint` (`oxlint`)
- `npm run typecheck` (`tsc -b`)
- `npm test` (`vitest run`)
- `npm run build` (`vite build`)
