import 'server-only'

import type { Payload } from 'payload'

import { khqrSvg } from '@/modules/tables/rules'
import type { DisplayFeed } from '@/shared/lib/customer-feed'

/** An ABA payment's "Thank you" stays this long after it is paid */
const THANK_YOU_MS = 15_000

/** The till's ABA payment, as ABA has it: the QR to scan, or just paid */
export type DisplayPayment =
     | { kind: 'qr'; key: string; amount: number; expiresAt: string; qrSvg: string }
     | { kind: 'paid'; key: string; amount: number }

/** What the customer display shows: the till's ticket and its payment */
export type CustomerDisplayState = { feed: DisplayFeed | null; payment: DisplayPayment | null }

type Branch = { organizationId: number; outletId: number }

/** Saves a till's feed (the POS, as the cashier works); an older one never replaces a newer */
export async function saveDisplayFeed(payload: Payload, branch: Branch, feed: DisplayFeed) {
     const { docs } = await payload.find({
          collection: 'customer-displays',
          where: {
               tenant: { equals: branch.organizationId },
               outlet: { equals: branch.outletId },
               till: { equals: feed.till },
          },
          limit: 1,
          pagination: false,
          depth: 0,
          overrideAccess: true,
     })
     const row = docs[0]
     if (row && row.at > feed.at) return
     const data = { feed, at: feed.at }
     if (row) {
          await payload.update({
               collection: 'customer-displays',
               id: row.id,
               data,
               depth: 0,
               overrideAccess: true,
          })
     } else {
          await payload.create({
               collection: 'customer-displays',
               data: {
                    ...data,
                    tenant: branch.organizationId,
                    outlet: branch.outletId,
                    till: feed.till,
               },
               depth: 0,
               overrideAccess: true,
          })
     }
}

/**
 * The customer display of a till (`till`; none: the branch's till that changed last): its ticket,
 * and the ABA payment it waits for — the QR drawn here from ABA's answer, never from the browser.
 * Read only: the POS and ABA's pushback settle the payment; a QR past its time is not shown.
 */
export async function loadCustomerDisplay(
     payload: Payload,
     branch: Branch & { till: string | null },
     now = new Date(),
): Promise<CustomerDisplayState> {
     const { docs } = await payload.find({
          collection: 'customer-displays',
          where: {
               tenant: { equals: branch.organizationId },
               outlet: { equals: branch.outletId },
               ...(branch.till ? { till: { equals: branch.till } } : {}),
          },
          sort: '-at',
          limit: 1,
          pagination: false,
          depth: 0,
          overrideAccess: true,
     })
     const feed = (docs[0]?.feed as DisplayFeed | undefined) ?? null
     if (!feed?.paying) return { feed, payment: null }

     const { docs: checkouts } = await payload.find({
          collection: 'checkout-payments',
          where: {
               tenant: { equals: branch.organizationId },
               outlet: { equals: branch.outletId },
               tranId: { equals: feed.paying },
          },
          limit: 1,
          pagination: false,
          depth: 0,
          overrideAccess: true,
     })
     const c = checkouts[0]
     if (!c) return { feed, payment: null }
     if (c.status === 'pending' && c.qrString && new Date(c.expiresAt) > now) {
          return {
               feed,
               payment: {
                    kind: 'qr',
                    key: c.tranId,
                    amount: c.amount,
                    expiresAt: c.expiresAt,
                    qrSvg: await khqrSvg(c.qrString),
               },
          }
     }
     if (
          c.status === 'paid' &&
          c.paidAt &&
          now.getTime() - new Date(c.paidAt).getTime() < THANK_YOU_MS
     ) {
          return { feed, payment: { kind: 'paid', key: c.tranId, amount: c.amount } }
     }
     return { feed, payment: null }
}
