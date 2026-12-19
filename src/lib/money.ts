// Integer minor unit arithmetic: 1 BDT = 100 poisha.

const BENGALI_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯']

export const CURRENCY_SYMBOLS: Record<string, string> = {
  BDT: '৳',
  USD: '$',
  EUR: '€',
  GBP: '£',
  INR: '₹',
}

export function toEnglishDigits(input: string): string {
  return input.replace(/[০-৯]/g, (ch) => {
    const idx = BENGALI_DIGITS.indexOf(ch)
    return idx >= 0 ? String(idx) : ch
  })
}

export function toBengaliDigits(input: string): string {
  return input.replace(/\d/g, (d) => BENGALI_DIGITS[Number(d)] ?? d)
}

/**
 * Parses a decimal string or number (major units like "150.50" or "১,২৫০")
 * safely into integer minor units (poisha) without floating-point accumulation errors.
 */
export function parseAmountToMinor(input: string | number): number {
  if (typeof input === 'number') {
    if (!Number.isFinite(input)) return 0
    return Math.round(input * 100)
  }
  const normalized = toEnglishDigits(input).replace(/[,৳$€£₹\s]/g, '').trim()
  if (!normalized) return 0
  const match = normalized.match(/^(-?)(\d*)(?:\.(\d*))?$/)
  if (!match) return 0
  const sign = match[1] === '-' ? -1 : 1
  const whole = match[2] ? Number.parseInt(match[2], 10) : 0
  const fracRaw = (match[3] ?? '').padEnd(3, '0')
  let frac = Number.parseInt(fracRaw.slice(0, 2), 10) || 0
  const thirdDigit = Number.parseInt(fracRaw[2] ?? '0', 10) || 0
  if (thirdDigit >= 5) {
    frac += 1
  }
  return sign * (whole * 100 + frac)
}

export function minorToMajor(minor: number): number {
  return minor / 100
}

export function minorToInputString(minor: number): string {
  if (!Number.isFinite(minor) || minor === 0) return ''
  const abs = Math.abs(Math.round(minor))
  const whole = Math.floor(abs / 100)
  const frac = abs % 100
  const sign = minor < 0 ? '-' : ''
  return frac === 0 ? `${sign}${whole}` : `${sign}${whole}.${String(frac).padStart(2, '0')}`
}

export interface FormatMoneyOptions {
  currency?: string
  locale?: 'en' | 'bn'
  hide?: boolean
  signed?: boolean
  compact?: boolean
  decimals?: boolean
}

export function formatMoney(minor: number, opts: FormatMoneyOptions = {}): string {
  const {
    currency = 'BDT',
    locale = 'en',
    hide = false,
    signed = false,
    compact = false,
    decimals = false,
  } = opts
  const symbol = CURRENCY_SYMBOLS[currency] ?? `${currency} `
  if (hide) return `${symbol}•••••`

  const rounded = Math.round(minor)
  const isNegative = rounded < 0
  const absMinor = Math.abs(rounded)
  const major = absMinor / 100

  let formatted: string
  if (compact && major >= 1000) {
    if (currency === 'BDT') {
      if (major >= 10_000_000) {
        formatted = `${(major / 10_000_000).toFixed(major >= 100_000_000 ? 0 : 2)}Cr`
      } else if (major >= 100_000) {
        formatted = `${(major / 100_000).toFixed(major >= 1_000_000 ? 1 : 2)}L`
      } else {
        formatted = `${(major / 1000).toFixed(1)}k`
      }
    } else if (major >= 1_000_000) {
      formatted = `${(major / 1_000_000).toFixed(1)}M`
    } else {
      formatted = `${(major / 1000).toFixed(1)}k`
    }
  } else {
    const showDecimals = decimals || absMinor % 100 !== 0
    formatted = new Intl.NumberFormat(currency === 'BDT' ? 'en-IN' : 'en-US', {
      minimumFractionDigits: showDecimals ? 2 : 0,
      maximumFractionDigits: showDecimals ? 2 : 0,
    }).format(major)
  }

  const localized = locale === 'bn' ? toBengaliDigits(formatted) : formatted
  const prefix = isNegative ? '-' : signed && rounded > 0 ? '+' : ''
  return `${prefix}${symbol}${localized}`
}

export function percentOf(part: number, total: number): number {
  if (total <= 0) return 0
  return Math.round((part / total) * 100)
}
