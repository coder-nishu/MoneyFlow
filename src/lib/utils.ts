import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function generateId(prefix?: string): string {
  const id =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
  return prefix ? `${prefix}_${id}` : id
}

/**
 * Returns YYYY-MM-DD in the given IANA timezone (default Asia/Dhaka).
 */
export function getDateKeyInTimezone(
  date: Date = new Date(),
  timeZone = 'Asia/Dhaka',
): string {
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
    const parts = formatter.formatToParts(date)
    const y = parts.find((p) => p.type === 'year')?.value ?? '1970'
    const m = parts.find((p) => p.type === 'month')?.value ?? '01'
    const d = parts.find((p) => p.type === 'day')?.value ?? '01'
    return `${y}-${m}-${d}`
  } catch {
    const y = date.getUTCFullYear()
    const m = String(date.getUTCMonth() + 1).padStart(2, '0')
    const d = String(date.getUTCDate()).padStart(2, '0')
    return `${y}-${m}-${d}`
  }
}

export function parseDateKey(dateKey: string): { year: number; month: number; day: number } {
  const [y, m, d] = dateKey.split('-').map((n) => Number.parseInt(n, 10))
  return { year: y || 1970, month: m || 1, day: d || 1 }
}

export function formatDateKey(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
}

/**
 * Day of week: 0 = Sunday .. 6 = Saturday (UTC date-key arithmetic, DST-safe).
 */
export function getDayOfWeek(dateKey: string): number {
  const { year, month, day } = parseDateKey(dateKey)
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay()
}

export function addDaysToKey(dateKey: string, days: number): string {
  const { year, month, day } = parseDateKey(dateKey)
  const dt = new Date(Date.UTC(year, month - 1, day + days))
  return formatDateKey(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate())
}

export function diffDaysBetweenKeys(fromKey: string, toKey: string): number {
  const a = parseDateKey(fromKey)
  const b = parseDateKey(toKey)
  const msA = Date.UTC(a.year, a.month - 1, a.day)
  const msB = Date.UTC(b.year, b.month - 1, b.day)
  return Math.round((msB - msA) / 86_400_000)
}

export function getMonthKey(dateKey: string): string {
  return dateKey.slice(0, 7)
}

export function getPrevMonthKey(monthKey: string): string {
  const [y, m] = monthKey.split('-').map((n) => Number.parseInt(n, 10))
  const dt = new Date(Date.UTC(y, m - 2, 1))
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`
}

export function getNextMonthKey(monthKey: string): string {
  const [y, m] = monthKey.split('-').map((n) => Number.parseInt(n, 10))
  const dt = new Date(Date.UTC(y, m, 1))
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`
}

export function getMonthRange(monthKey: string): { start: string; end: string } {
  const [y, m] = monthKey.split('-').map((n) => Number.parseInt(n, 10))
  const last = getDaysInMonth(y, m)
  return {
    start: formatDateKey(y, m, 1),
    end: formatDateKey(y, m, last),
  }
}

export function getWeekStartKey(dateKey: string, weekStartsOn = 1): string {
  const dow = getDayOfWeek(dateKey)
  const delta = (dow - weekStartsOn + 7) % 7
  return addDaysToKey(dateKey, -delta)
}

export function formatReadableDate(dateKey: string, locale: 'en' | 'bn' = 'en'): string {
  const { year, month, day } = parseDateKey(dateKey)
  const dt = new Date(Date.UTC(year, month - 1, day))
  return new Intl.DateTimeFormat(locale === 'bn' ? 'bn-BD' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt)
}

export function formatShortDate(dateKey: string, locale: 'en' | 'bn' = 'en'): string {
  const { year, month, day } = parseDateKey(dateKey)
  const dt = new Date(Date.UTC(year, month - 1, day))
  return new Intl.DateTimeFormat(locale === 'bn' ? 'bn-BD' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(dt)
}

export function formatMonthLabel(monthKey: string, locale: 'en' | 'bn' = 'en'): string {
  const [y, m] = monthKey.split('-').map((n) => Number.parseInt(n, 10))
  const dt = new Date(Date.UTC(y, m - 1, 1))
  return new Intl.DateTimeFormat(locale === 'bn' ? 'bn-BD' : 'en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt)
}

export async function sha256Hex(text: string): Promise<string> {
  const data = new TextEncoder().encode(text)
  const hashBuffer = await crypto.subtle.digest('SHA-256', data)
  const bytes = Array.from(new Uint8Array(hashBuffer))
  return bytes.map((b) => b.toString(16).padStart(2, '0')).join('')
}

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
