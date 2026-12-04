'use server'

import config from '@payload-config'
import { getPayload } from 'payload'

import { findCurrentVisit, findTableEntry } from '@/modules/ordering'

import { visitLink } from '../server/visit-link'
import type { BillingErrorCode } from '../validation/errors'
import { requestBillSchema } from '../validation/billing.schema'

export type RequestBillResult = { ok: true; link: string } | { ok: false; error: BillingErrorCode }

/**
 * The guest's "Request bill" (guide S06 → S07): the table's current visit becomes "Awaiting
 * payment" — staff see "Bill requested". Public: the table's QR link is the key. Returns the
 * phone's private link to this visit's bill (it shows the receipt once paid).
 */
export async function requestBill(input: unknown): Promise<RequestBillResult> {
     const parsed = requestBillSchema.safeParse(input)
     if (!parsed.success) return { ok: false, error: 'invalidTable' }
     const payload = await getPayload({ config })
     const { org, table, key } = parsed.data
     const entry = await findTableEntry(payload, { orgSlug: org, label: table, key })
     if (entry.kind !== 'ok') return { ok: false, error: 'invalidTable' }

     try {
          const { current } = await findCurrentVisit(payload, {
               organizationId: entry.organization.id,
               outletId: entry.outlet.id,
               tableId: entry.table.id,
          })
          if (!current) return { ok: false, error: 'nothingToPay' }
          if (current.status === 'open') {
               // tok-scan's server, for a guest (no account): the visit was found from the QR key
               await payload.update({
                    collection: 'table-sessions',
                    id: current.id,
                    data: { status: 'awaiting_payment' },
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
