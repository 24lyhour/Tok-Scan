/** Exchange rates — plain values, safe to import in client forms. */

/** manual: added by the owner · market: added by the daily job (Automatic) */
export const EXCHANGE_RATE_SOURCES = ['manual', 'market'] as const
export type ExchangeRateSource = (typeof EXCHANGE_RATE_SOURCES)[number]
