'use server'

import config from '@payload-config'
import { getPayload } from 'payload'

import { findCurrentVisit, findTableEntry } from '@/modules/ordering'
import { abaIsOn, guestChoices, guestPaymentsOf } from '@/modules/payment-methods'

import { visitLink } from '../server/visit-link'
import type { BillingErrorCode } from '../validation/errors'
import { staffPaySchema } from '../validation/billing.schema'

export type RequestBillResult = { ok: true; link: string } | { ok: false; error: BillingErrorCode }

/**
 * The guest chose Card or Cash (guide S08): the table's current visit becomes "Awaiting payment" —
 * staff see "Bill requested · Card". Choosing again only changes the method. Public: the table's QR
 * link is the key. Returns the phone's private link to this visit's bill (the receipt once paid).
 */
export async function requestBill(input: unknown): Promise<RequestBillResult> {
     const parsed = staffPaySchema.safeParse(input)
     if (!parsed.success) return { ok: false, error: 'invalidTable' }
     const payload = await getPayload({ config })
     const { org, table, key, method } = parsed.data
     const entry = await findTableEntry(payload, { orgSlug: org, label: table, key })
     if (entry.kind !== 'ok') return { ok: false, error: 'invalidTable' }
     // What the guest was offered (the owner's switches; nothing usable: a staff member takes it)
     const offered = guestChoices(
          guestPaymentsOf(entry.organization),
          await abaIsOn(payload, entry.organization.id),
     )
     if (!offered.includes(method)) return { ok: false, error: 'methodOff' }

     try {
          const { current } = await findCurrentVisit(payload, {
               organizationId: entry.organization.id,
               outletId: entry.outlet.id,
               tableId: entry.table.id,
          })
          if (!current) return { ok: false, error: 'nothingToPay' }
          if (current.status !== 'awaiting_payment' || current.billMethod !== method) {
               // tok-scan's server, for a guest (no account): the visit was found from the QR key
               await payload.update({
                    collection: 'table-sessions',
                    id: current.id,
                    data: { status: 'awaiting_payment', billMethod: method },
                    depth: 0,
                    overrideAccess: true,
               })
          }
          return { ok: true, link: visitLink(payload.secret, current.id) }
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Billing: requesting the bill failed' })
          return { ok: false, error: 'generic' }
     }
}
