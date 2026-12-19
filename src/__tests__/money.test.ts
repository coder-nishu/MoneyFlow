import { describe, expect, it } from 'vitest'
import {
  formatMoney,
  parseAmountToMinor,
  percentOf,
  toBengaliDigits,
  toEnglishDigits,
} from '../lib/money'

describe('money arithmetic (integer poisha minor units)', () => {
  it('parses decimal amounts safely without floating point drift', () => {
    expect(parseAmountToMinor('0.1')).toBe(10)
    expect(parseAmountToMinor('0.2')).toBe(20)
    expect(parseAmountToMinor('0.1') + parseAmountToMinor('0.2')).toBe(30)
    expect(parseAmountToMinor('150.50')).toBe(15050)
    expect(parseAmountToMinor('1,250.75')).toBe(125075)
    expect(parseAmountToMinor('৳ 35,000')).toBe(3500000)
    expect(parseAmountToMinor('-420.25')).toBe(-42025)
  })

  it('rounds third decimal place cleanly', () => {
    expect(parseAmountToMinor('10.125')).toBe(1013)
    expect(parseAmountToMinor('10.124')).toBe(1012)
  })

  it('handles Bengali digits seamlessly', () => {
    expect(toEnglishDigits('১,৫০০.৫০')).toBe('1,500.50')
    expect(parseAmountToMinor('১৫০')).toBe(15000)
    expect(toBengaliDigits('250')).toBe('২৫০')
  })

  it('formats BDT currency and respects privacy hide mode', () => {
    expect(formatMoney(3500000, { currency: 'BDT' })).toBe('৳35,000')
    expect(formatMoney(15050, { currency: 'BDT' })).toBe('৳150.50')
    expect(formatMoney(150000, { currency: 'BDT', hide: true })).toBe('৳•••••')
    expect(formatMoney(-50000, { currency: 'BDT' })).toBe('-৳500')
    expect(formatMoney(50000, { currency: 'BDT', signed: true })).toBe('+৳500')
  })

  it('computes percentages safely on zero total', () => {
    expect(percentOf(50, 0)).toBe(0)
    expect(percentOf(25, 100)).toBe(25)
  })
})
