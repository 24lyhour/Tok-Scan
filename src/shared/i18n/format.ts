/**
 * Locale-aware formatting helpers. Plain functions — safe on server and client.
 */
import { getLocaleConfig, type Locale } from './locales'
import { RESTAURANT_TIME_ZONE } from '../lib/time'

/** Fill `{name}` placeholders: interpolate('{n} tables', { n: 16 }) → '16 tables'. Unknown names stay. */
export function interpolate(template: string, values: Record<string, string | number>): string {
     return template.replace(/\{(\w+)\}/g, (match, key: string) =>
          key in values ? String(values[key]) : match,
     )
}

const khmerDigits = ['០', '១', '២', '៣', '៤', '៥', '៦', '៧', '៨', '៩']

/** Digits in the reader's script (Khmer numerals for km). Use for counts and steps — not prices. */
export function localizeDigits(value: string | number, locale: Locale): string {
     const text = String(value)
     return locale === 'km' ? text.replace(/\d/g, (d) => khmerDigits[Number(d)]!) : text
}

/** Plural forms of one message. Khmer and Chinese only need `other`. */
export type PluralForms = { one?: string; other: string }

/**
 * Pick the right plural form and fill `{count}`:
 * plural('en', 1, { one: '{count} table', other: '{count} tables' }) → '1 table'
 */
export function plural(locale: Locale, count: number, forms: PluralForms): string {
     const category = new Intl.PluralRules(getLocaleConfig(locale).intl).select(count)
     const template = (category === 'one' && forms.one) || forms.other
     return interpolate(template, { count: localizeDigits(count, locale) })
}

/** Grouped number in the reader's convention, e.g. 125,700 */
export function formatNumber(value: number, locale: Locale): string {
     return localizeDigits(
          new Intl.NumberFormat(getLocaleConfig(locale).intl).format(value),
          locale,
     )
}

export type Currency = 'USD' | 'KHR'

/**
 * Money, written the way Cambodian menus and receipts do (guide p.03) in every language:
 * USD → "$6.50" / "$19", KHR → "KHR 26,700". Latin digits so prices stay readable at a glance.
 * `cents`: always two decimals ("$19.00", "$0.00"), so columns of a finance report line up.
 */
export function formatMoney(
     amount: number,
     currency: Currency = 'USD',
     { cents = false }: { cents?: boolean } = {},
): string {
     return new Intl.NumberFormat('en-US', {
          style: 'currency',
          currency,
          currencyDisplay: currency === 'USD' ? 'narrowSymbol' : 'code',
          minimumFractionDigits:
               currency === 'KHR' ? 0 : cents || !Number.isInteger(amount) ? 2 : 0,
          maximumFractionDigits: currency === 'KHR' ? 0 : 2,
     })
          .format(amount)
          .replace(/ /g, ' ')
}

/**
 * Date in the reader's language, e.g. "10 Dec 2026" / "១០ ធ្នូ ២០២៦" / "2026年12月10日" — the day it
 * is at the restaurant (Phnom Penh), so a server in UTC never shows the day before.
 */
export function formatDate(value: string | Date, locale: Locale): string {
     return localizeDigits(
          new Intl.DateTimeFormat(getLocaleConfig(locale).intl, {
               dateStyle: 'medium',
               timeZone: RESTAURANT_TIME_ZONE,
          }).format(new Date(value)),
          locale,
     )
}

/** "10 Dec 2026, 14:05" — a moment at the restaurant (Phnom Penh), in the reader's language */
export function formatDateTime(value: string | Date, locale: Locale): string {
     return localizeDigits(
          new Intl.DateTimeFormat(getLocaleConfig(locale).intl, {
               dateStyle: 'medium',
               timeStyle: 'short',
               timeZone: RESTAURANT_TIME_ZONE,
               ...(locale === 'km' ? { hourCycle: 'h23' as const } : {}),
          }).format(new Date(value)),
          locale,
     )
}

/** "25 Nov" — a day at the restaurant (Phnom Penh), whatever the server's time zone */
export function formatDay(value: number | Date, locale: Locale): string {
     return localizeDigits(
          new Intl.DateTimeFormat(getLocaleConfig(locale).intl, {
               day: 'numeric',
               month: 'short',
               timeZone: RESTAURANT_TIME_ZONE,
          }).format(new Date(value)),
          locale,
     )
}

/** "Tue" / "អង្គារ" / "周二" — the weekday at the restaurant (Phnom Penh) */
export function formatWeekday(value: string | number | Date, locale: Locale): string {
     return new Intl.DateTimeFormat(getLocaleConfig(locale).intl, {
          weekday: 'short',
          timeZone: RESTAURANT_TIME_ZONE,
     }).format(new Date(value))
}

/** An hour of the day, 0–23 → "7 PM" (en) · "១៩:០០" (km) · "19:00" (zh) */
export function formatHour(hour: number, locale: Locale): string {
     return locale === 'en'
          ? `${hour % 12 || 12} ${hour < 12 ? 'AM' : 'PM'}`
          : localizeDigits(`${String(hour).padStart(2, '0')}:00`, locale)
}

/** "Aug 2026" — month and year (lists that show when something started). */
export function formatMonth(value: string | Date, locale: Locale): string {
     return localizeDigits(
          new Intl.DateTimeFormat(getLocaleConfig(locale).intl, {
               month: 'short',
               year: 'numeric',
          }).format(new Date(value)),
          locale,
     )
}

/**
 * "22:00" → "10:00 PM" (en) · "២២:០០" (km) · "22:00" (zh) — the reader's own clock style.
 * Khmer uses the 24-hour clock: ICU's 12-hour Khmer format mixes in a Latin "PM".
 */
export function formatTime(value: string, locale: Locale): string {
     const [h = 0, m = 0] = value.split(':').map(Number)
     return localizeDigits(
          new Intl.DateTimeFormat(getLocaleConfig(locale).intl, {
               hour: 'numeric',
               minute: '2-digit',
               ...(locale === 'km' ? { hourCycle: 'h23' as const } : {}),
          }).format(new Date(2000, 0, 1, h, m)),
          locale,
     )
}

/**
 * USD → Riel at the outlet's rate, rounded to the nearest `step` (decision 2026-11-30: USD exact,
 * KHR to the nearest 100). `usdToKhr(6.5, 4100)` → 26,700.
 */
export function usdToKhr(usd: number, rate: number, step = 100): number {
     return Math.round((usd * rate) / step) * step
}
