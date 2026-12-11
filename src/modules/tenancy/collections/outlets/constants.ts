/** Outlet options, defaults and limits — plain values, safe to import in client forms. */
export const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const
export type Weekday = (typeof WEEKDAYS)[number]

export const OUTLET_LIMITS = {
     name: 80,
     address: 200,
     vatTin: 30,
     wifiName: 64,
     wifiPassword: 64,
} as const

/**
 * Exchange rate (Settings → Payments, decided 2026-12-11): typed by hand, or automatic — the market
 * rate fetched once a day, rounded to a step (4,103 → 4,100) and moved by an adjustment (−50).
 */
export const RATE_MODES = ['manual', 'auto'] as const
export type RateMode = (typeof RATE_MODES)[number]
/** Round the market rate to the nearest … Riel (1 = exact) */
export const RATE_ROUNDINGS = [1, 10, 50, 100] as const
export type RateRounding = (typeof RATE_ROUNDINGS)[number]
/** The adjustment stays within ± this many Riel */
export const RATE_ADJUST_LIMIT = 500
/** A new branch: Manual (the owner chooses Automatic), and if switched: nearest 100, no adjustment */
export const RATE_DEFAULTS: { mode: RateMode; rounding: RateRounding; adjust: number } = {
     mode: 'manual',
     rounding: 100,
     adjust: 0,
}

/** New-outlet defaults — used by the collection AND the onboarding form, so they never drift. */
export const OUTLET_DEFAULTS = {
     exchangeRate: 4100,
     vatEnabled: true,
     vatPercent: 10,
     serviceChargeEnabled: true,
     serviceChargePercent: 5,
     lightingTaxEnabled: false,
     lightingTaxPercent: 3,
     days: [...WEEKDAYS] as Weekday[],
     opens: '10:00',
     closes: '22:00',
}
