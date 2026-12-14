import 'server-only'

import type { Payload } from 'payload'

import type { Organization, PlanInvoice } from '@/payload-types'
import { relationId } from '@/shared/lib/payload'

import { isReceiptKey, receiptKey } from '../logic/receipt-key'

/** The server's secret signs share links; without it (never in production) nothing can be shared */
const secret = () => process.env.PAYLOAD_SECRET || null

/** A PAID plan invoice by its number (of this restaurant, when given) */
async function paidInvoice(payload: Payload, number: string, organizationId?: number) {
     const { docs } = await payload.find({
          collection: 'plan-invoices',
          where: {
               and: [
                    { number: { equals: number } },
                    { status: { equals: 'paid' } },
                    ...(organizationId ? [{ tenant: { equals: organizationId } }] : []),
               ],
          },
          limit: 1,
          pagination: false,
          depth: 0,
          overrideAccess: true,
     })
     return docs[0] ?? null
}

/** What the receipt shows: the invoice, who was billed (restaurant, owner's email), its share key */
async function receiptOf(payload: Payload, invoice: PlanInvoice, organization: Organization) {
     const ownerId = relationId(organization.owner)
     const owner =
          typeof organization.owner === 'object' && organization.owner
               ? organization.owner
               : ownerId
                 ? await payload
                        .findByID({
                             collection: 'users',
                             id: ownerId,
                             depth: 0,
                             overrideAccess: true,
                        })
                        .catch(() => null)
                 : null
     const key = secret()
     return {
          invoice,
          restaurant: organization.name,
          ownerEmail: owner?.email ?? null,
          shareKey: key ? receiptKey(key, invoice) : null,
     }
}

/**
 * The owner's own receipt: a PAID plan invoice of this restaurant, by its number — null when there
 * is none (another restaurant's, unpaid, cancelled, mistyped). Full access, scoped here.
 */
export async function loadPlanReceipt(
     payload: Payload,
     organization: Organization,
     number: string,
) {
     const invoice = await paidInvoice(payload, number, organization.id)
     return invoice ? receiptOf(payload, invoice, organization) : null
}

/**
 * A shared receipt (no login): only with that invoice's share key — a wrong key is the same "not
 * found" as an unknown number, so a link can't be used to guess others.
 */
export async function loadSharedReceipt(payload: Payload, number: string, key: string) {
     const signing = secret()
     if (!signing || !key) return null
     const invoice = await paidInvoice(payload, number)
     if (!invoice || !isReceiptKey(signing, invoice, key)) return null
     const organizationId = relationId(invoice.tenant)
     if (!organizationId) return null
     const organization = await payload
          .findByID({
               collection: 'organizations',
               id: organizationId,
               depth: 1,
               overrideAccess: true,
          })
          .catch(() => null)
     return organization ? receiptOf(payload, invoice, organization) : null
}

export type PlanReceipt = NonNullable<Awaited<ReturnType<typeof loadPlanReceipt>>>
