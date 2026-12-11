import 'server-only'

import type { Payload, PayloadRequest } from 'payload'

import type { Outlet } from '@/payload-types'
import { OUTLET_DEFAULTS } from '@/modules/tenancy/rules'

import { rateStatuses } from '../logic/exchange-rate'
import type { ExchangeRateRow } from '../types'

/** Newest first; older ones are rarely needed (the table pages in the browser) */
const LIST_LIMIT = 200

/**
 * A branch's exchange rates, newest first: scheduled ones (from a later day) on top, then the rate
 * in use, then earlier ones. A branch with none yet
 * (made after 2026-12-11, before any rate was added) shows the rate set at its setup, as one row
 * that can't be edited or deleted — Add rate starts the list.
 */
export async function loadExchangeRates(
     payload: Payload,
     outlet: Pick<Outlet, 'id' | 'currency'>,
     user: PayloadRequest['user'],
): Promise<ExchangeRateRow[]> {
     const { docs } = await payload.find({
          collection: 'exchange-rates',
          where: { outlet: { equals: outlet.id } },
          sort: ['-activeFrom', '-id'],
          limit: LIST_LIMIT,
          depth: 0,
          user,
          overrideAccess: false,
     })
     if (docs.length === 0)
          return [
               {
                    id: null,
                    rate: outlet.currency?.exchangeRate ?? OUTLET_DEFAULTS.exchangeRate,
                    activeFrom: null,
                    source: 'manual',
                    marketRate: null,
                    status: 'inUse',
               },
          ]
     const statuses = rateStatuses(docs.map((d) => d.activeFrom))
     return docs.map((d, i) => ({
          id: d.id,
          rate: d.rate,
          activeFrom: d.activeFrom,
          source: d.source,
          marketRate: d.marketRate ?? null,
          status: statuses[i] ?? 'earlier',
     }))
}
