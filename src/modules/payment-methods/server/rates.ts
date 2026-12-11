// No 'server-only' here: `yarn rate:refresh` (payload run) uses it too. Nothing secret in it.
import type { Payload, PayloadRequest } from 'payload'

import type { ExchangeRate, Outlet } from '@/payload-types'
import { OUTLET_DEFAULTS } from '@/modules/tenancy/rules'
import { relationId } from '@/shared/lib/payload'

import { autoRate, type MarketRate, rateSettingsOf } from '../logic/exchange-rate'

/**
 * Who is writing: the signed-in owner (access rules on), or the daily job (no user: rules
 * bypassed on purpose — system work, scoped by the branch id it was given).
 */
export type RateAuth = { user: PayloadRequest['user'] | null }
const access = ({ user }: RateAuth) =>
     user ? { user, overrideAccess: false } : { overrideAccess: true }

type BranchRef = Pick<Outlet, 'id' | 'currency'> & { tenant?: Outlet['tenant'] }

/**
 * The rate in use at a branch: its row with the latest `activeFrom` that has started (a scheduled
 * one, from tomorrow, isn't yet). Null: none yet.
 */
export async function latestRate(
     payload: Payload,
     outletId: number,
     auth: RateAuth,
     now = new Date(),
): Promise<ExchangeRate | null> {
     const { docs } = await payload.find({
          collection: 'exchange-rates',
          where: {
               outlet: { equals: outletId },
               activeFrom: { less_than_equal: now.toISOString() },
          },
          sort: ['-activeFrom', '-id'],
          limit: 1,
          depth: 0,
          ...access(auth),
     })
     return docs[0] ?? null
}

/** Write a branch's `currency` group (only it) */
async function saveCurrency(
     payload: Payload,
     outletId: number,
     currency: NonNullable<Outlet['currency']>,
     auth: RateAuth,
) {
     await payload.update({
          collection: 'outlets',
          id: outletId,
          data: { currency },
          depth: 0,
          ...access(auth),
     })
}

/**
 * After the list changed: the branch's rate becomes its latest row's, so the POS, bills and Riel
 * prices (which read `outlets.currency.exchangeRate`) follow. No row left: the rate stays as it is.
 */
export async function syncActiveRate(
     payload: Payload,
     outlet: BranchRef,
     auth: RateAuth,
): Promise<number | null> {
     const latest = await latestRate(payload, outlet.id, auth)
     if (!latest) return null
     if (latest.rate !== outlet.currency?.exchangeRate)
          await saveCurrency(
               payload,
               outlet.id,
               { ...outlet.currency, exchangeRate: latest.rate },
               auth,
          )
     return latest.rate
}

/**
 * Automatic: today's market rate, rounded and adjusted (`settings` = new rounding / adjustment,
 * if they're being saved). A new `market` row only when the rate in use changes — the list shows
 * the changes, not one row a day. The market rate and its date are kept on the branch either way.
 */
export async function applyMarketRate(
     payload: Payload,
     outlet: BranchRef,
     market: MarketRate,
     auth: RateAuth,
     settings: Partial<NonNullable<Outlet['currency']>> = {},
): Promise<number> {
     const currency = { ...outlet.currency, ...settings }
     const s = rateSettingsOf(currency)
     const rate = autoRate(market.rate, s.rounding, s.adjust)
     const latest = await latestRate(payload, outlet.id, auth)
     if (latest?.rate !== rate) {
          const tenant = relationId(outlet.tenant)
          await payload.create({
               collection: 'exchange-rates',
               data: {
                    outlet: outlet.id,
                    rate,
                    activeFrom: new Date().toISOString(),
                    source: 'market',
                    marketRate: market.rate,
                    ...(tenant ? { tenant } : {}),
               },
               depth: 0,
               ...access(auth),
          })
     }
     await saveCurrency(
          payload,
          outlet.id,
          {
               ...currency,
               exchangeRate: rate,
               marketRate: market.rate,
               marketRateAt: market.at.toISOString(),
          },
          auth,
     )
     return rate
}

/**
 * The rate to use NOW at a branch — what new bills, Take payment, the drawer and Riel prices read.
 * A rate scheduled for 00:00 is used from 00:00 exactly (no waiting for the daily job). A branch
 * with no rates yet: the one from its setup. Read-only, scoped by the branch id (guest pages too).
 */
export async function exchangeRateNow(
     payload: Payload,
     outlet: Pick<Outlet, 'id' | 'currency'>,
): Promise<number> {
     try {
          const latest = await latestRate(payload, outlet.id, { user: null })
          if (latest) return latest.rate
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Exchange rate: reading the rate failed' })
     }
     return outlet.currency?.exchangeRate ?? OUTLET_DEFAULTS.exchangeRate
}

/**
 * The daily job: each branch's saved rate follows the rate in use — a rate scheduled for today
 * started at 00:00 (pages reading the saved number see it too). Branches with no rates: untouched.
 */
export async function syncAllRates(payload: Payload): Promise<number> {
     const { docs } = await payload.find({
          collection: 'outlets',
          select: { currency: true },
          depth: 0,
          pagination: false,
          overrideAccess: true,
     })
     let changed = 0
     for (const outlet of docs) {
          const before = outlet.currency?.exchangeRate
          const rate = await syncActiveRate(payload, outlet, { user: null })
          if (rate !== null && rate !== before) changed++
     }
     return changed
}
