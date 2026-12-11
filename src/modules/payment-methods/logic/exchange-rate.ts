/**
 * Automatic exchange rate (Settings → Payments, decided 2026-12-11) — plain functions, no I/O.
 *
 * The market rate comes from ExchangeRate-API's open endpoint (no key, updated once a day, free for
 * commercial use; the National Bank of Cambodia's site refuses automated reads). Its terms ask for
 * the credit "Rates By Exchange Rate API" wherever the rate is shown, and at most one request a day
 * is plenty: one daily job fetches it once for every branch.
 */
import {
     OUTLET_DEFAULTS,
     RATE_ADJUST_LIMIT,
     RATE_DEFAULTS,
     RATE_ROUNDINGS,
     type RateMode,
     type RateRounding,
} from '@/modules/tenancy/rules'

import { EXCHANGE_RATE_LIMITS } from '../validation/exchange-rate.schema'

export const MARKET_RATE_URL = 'https://open.er-api.com/v6/latest/USD'
/** The credit the source asks for, linked */
export const MARKET_RATE_SOURCE = {
     label: 'Rates By Exchange Rate API',
     url: 'https://www.exchangerate-api.com',
} as const
/** Older than this, the card says the rate couldn't be updated (the job runs every 24 hours) */
export const MARKET_RATE_STALE_HOURS = 36

export type MarketRate = { rate: number; at: Date }

/**
 * The market rate in a response of the source, or null if it isn't one we trust: not a success, no
 * KHR, or a rate outside what a branch may use (a broken feed must never price a bill).
 *   {"result":"success","time_last_update_unix":1765411351,"rates":{"KHR":4103.23,…}}
 */
export function readMarketRate(body: unknown): MarketRate | null {
     if (!body || typeof body !== 'object') return null
     const b = body as { result?: unknown; time_last_update_unix?: unknown; rates?: unknown }
     if (b.result !== 'success' || !b.rates || typeof b.rates !== 'object') return null
     const rate = (b.rates as Record<string, unknown>).KHR
     if (typeof rate !== 'number' || !Number.isFinite(rate)) return null
     if (rate < EXCHANGE_RATE_LIMITS.min || rate > EXCHANGE_RATE_LIMITS.max) return null
     const unix = b.time_last_update_unix
     const at = typeof unix === 'number' && unix > 0 ? new Date(unix * 1000) : new Date()
     return { rate, at }
}

/** A rounding we offer, else the default (100) */
export const roundingOf = (value: unknown): RateRounding =>
     RATE_ROUNDINGS.find((r) => r === value) ?? RATE_DEFAULTS.rounding

/** An adjustment within ± the limit, in whole Riel (0 if none) */
export const adjustOf = (value: unknown): number =>
     typeof value === 'number' && Number.isFinite(value)
          ? Math.max(-RATE_ADJUST_LIMIT, Math.min(RATE_ADJUST_LIMIT, Math.round(value)))
          : 0

/**
 * The rate a branch uses in Automatic: the market rate rounded to the nearest step, then adjusted,
 * kept within the limits every rate has.
 *   autoRate(4103.23, 100, 0) → 4100 · autoRate(4103.23, 10, 0) → 4100 · autoRate(4155, 100, -50) → 4150
 */
export function autoRate(market: number, rounding: RateRounding, adjust: number): number {
     const rounded = Math.round(market / rounding) * rounding + adjustOf(adjust)
     return Math.max(EXCHANGE_RATE_LIMITS.min, Math.min(EXCHANGE_RATE_LIMITS.max, rounded))
}

/** Has the market rate not been updated for too long? (no date yet counts as stale) */
export function isMarketRateStale(at: Date | string | null | undefined, now = new Date()): boolean {
     if (!at) return true
     const time = new Date(at).getTime()
     if (Number.isNaN(time)) return true
     return now.getTime() - time > MARKET_RATE_STALE_HOURS * 3600_000
}

/** A branch's exchange-rate settings, as stored on the outlet (`currency` group) */
export type RateSettings = {
     mode: RateMode
     rate: number
     rounding: RateRounding
     adjust: number
     market: number | null
     marketAt: string | null
}

type OutletCurrency = {
     exchangeRate?: number | null
     rateMode?: RateMode | null
     rateRounding?: number | null
     rateAdjust?: number | null
     marketRate?: number | null
     marketRateAt?: string | null
} | null

/** The settings of a branch, with defaults for what was never set */
export function rateSettingsOf(currency: OutletCurrency | undefined): RateSettings {
     return {
          mode: currency?.rateMode === 'auto' ? 'auto' : 'manual',
          rate: currency?.exchangeRate ?? OUTLET_DEFAULTS.exchangeRate,
          rounding: roundingOf(currency?.rateRounding),
          adjust: adjustOf(currency?.rateAdjust),
          market: currency?.marketRate ?? null,
          marketAt: currency?.marketRateAt ?? null,
     }
}

/* ───────── Scheduled rates (a rate from tomorrow) ───────── */

/** Where a rate stands now: scheduled (starts later), in use (the latest started), or earlier */
export type RateStatus = 'scheduled' | 'inUse' | 'earlier'

/**
 * The status of each rate, the rows sorted newest `activeFrom` first: the first that has started
 * is in use; those after it are earlier; those before it haven't started (scheduled).
 */
export function rateStatuses(
     activeFroms: readonly (string | null)[],
     now = new Date(),
): RateStatus[] {
     let found = false
     return activeFroms.map((at) => {
          if (at && new Date(at).getTime() > now.getTime()) return 'scheduled'
          if (found) return 'earlier'
          found = true
          return 'inUse'
     })
}
