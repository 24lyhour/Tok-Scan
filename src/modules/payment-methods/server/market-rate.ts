// No 'server-only' here: `yarn rate:refresh` (payload run) uses it too. Nothing secret in it.
import type { Payload } from 'payload'

import { MARKET_RATE_URL, type MarketRate, readMarketRate } from '../logic/exchange-rate'
import { applyMarketRate } from './rates'

/** One fetch serves every request of this server for an hour (the source updates once a day) */
const MEMO_MS = 3600_000
let memo: { value: MarketRate; until: number } | null = null

/**
 * Today's USD → KHR market rate from ExchangeRate-API, or null if it can't be had (offline, slow,
 * rate-limited, a reply we don't trust). Never throws: callers keep the last rate they have.
 */
export async function fetchMarketRate(log?: Payload['logger']): Promise<MarketRate | null> {
     if (memo && memo.until > Date.now()) return memo.value
     try {
          const res = await fetch(MARKET_RATE_URL, {
               cache: 'no-store',
               signal: AbortSignal.timeout(8000),
               headers: { accept: 'application/json' },
          })
          if (!res.ok) {
               log?.warn({ msg: 'Exchange rate: the source answered', status: res.status })
               return null
          }
          const value = readMarketRate(await res.json())
          if (!value) {
               log?.warn({ msg: 'Exchange rate: the source sent no usable KHR rate' })
               return null
          }
          memo = { value, until: Date.now() + MEMO_MS }
          return value
     } catch (error) {
          log?.warn({ err: error, msg: 'Exchange rate: the source could not be reached' })
          return null
     }
}

/**
 * The daily job: every branch on Automatic gets today's rate (one fetch for all of them) — a new
 * row in its list when the rate changes. A branch on Manual is never touched. If the source is
 * down, nothing changes and the branches keep their last rate. System work: no signed-in user.
 */
export async function refreshAutoRates(
     payload: Payload,
): Promise<{ ok: true; updated: number; rate: number } | { ok: false; reason: 'source' }> {
     const market = await fetchMarketRate(payload.logger)
     if (!market) return { ok: false, reason: 'source' }

     const { docs } = await payload.find({
          collection: 'outlets',
          where: { 'currency.rateMode': { equals: 'auto' } },
          select: { currency: true, tenant: true },
          depth: 0,
          pagination: false,
          overrideAccess: true,
     })
     let updated = 0
     for (const outlet of docs) {
          try {
               await applyMarketRate(payload, outlet, market, { user: null })
               updated++
          } catch (error) {
               payload.logger.error({
                    err: error,
                    msg: 'Exchange rate: updating a branch failed',
                    outlet: outlet.id,
               })
          }
     }
     return { ok: true, updated, rate: market.rate }
}
