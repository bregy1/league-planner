import type { TFunction } from 'i18next'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

export function ago(t: TFunction, then: number, now: number): string {
  const passed = Math.max(0, now - then)
  if (passed < MINUTE) return t('time.now')
  if (passed < HOUR) return t('time.minutes', { n: Math.floor(passed / MINUTE) })
  if (passed < DAY) return t('time.hours', { n: Math.floor(passed / HOUR) })
  return t('time.days', { n: Math.floor(passed / DAY) })
}

/** Digits only, so that no month name in another language appears. */
export function dateTime(locale: string, at: number): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' }).format(at)
}

/** The time of today, and with the day when it was another one. */
export function sinceWhen(locale: string, at: number, now: number): string {
  const isToday = new Date(at).toDateString() === new Date(now).toDateString()
  return isToday ? new Intl.DateTimeFormat(locale, { timeStyle: 'short' }).format(at) : dateTime(locale, at)
}

export function wholeNumber(locale: string, value: number): string {
  return new Intl.NumberFormat(locale).format(value)
}

/** For texts with one form for 1 and another for more: the number to choose by, and the one to show. */
export function count(locale: string, value: number, name = 'n') {
  return { count: value, [name]: wholeNumber(locale, value) }
}

export function date(locale: string, at: number): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'short' }).format(at)
}

/** spec: STAT-005.S3 — counts calendar days by the clock of this PC, not hours. */
export function day(t: TFunction, locale: string, at: number, now: number): string {
  const midnight = (time: number) => new Date(time).setHours(0, 0, 0, 0)
  // Rounded, because a day has 23 or 25 hours when the clocks change.
  const days = Math.round((midnight(now) - midnight(at)) / DAY)
  if (days <= 0) return t('day.today')
  if (days === 1) return t('day.yesterday')
  return days < 30 ? t('time.days', { n: days }) : date(locale, at)
}

export function decimal(locale: string, value: number, digits: number, signed = false): string {
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    signDisplay: signed ? 'exceptZero' : 'auto',
  }).format(value)
}
