import 'server-only'

import type { Payload, PayloadRequest } from 'payload'

import { exchangeRateNow } from '@/modules/payment-methods'
import { markOrdersPaid } from '@/modules/ordering'
import type { Invoice, Organization, Outlet, TableSession } from '@/payload-types'
import { usdToKhr } from '@/shared/i18n/format'
import { inBackground } from '@/shared/lib/background'

import type { BillTotals } from '../logic/bill'
import { invoiceMonth, invoiceNumber, invoicePrefix, nextInvoiceSequence } from '../logic/numbers'
import type { VisitBill } from './bill'
import { alertBillPaid } from './telegram-alert'

/** The month's next invoice number of this restaurant (numbers are zero-padded: text order works) */
async function nextInvoiceNumber(payload: Payload, organization: Organization, now: Date) {
     const prefix = invoicePrefix(organization.code, invoiceMonth(now))
     const { docs } = await payload.find({
          collection: 'invoices',
          where: { tenant: { equals: organization.id }, number: { contains: prefix } },
          select: { number: true },
          sort: '-number',
          limit: 1,
          pagination: false,
          depth: 0,
          overrideAccess: true,
     })
     return invoiceNumber(
          prefix,
          nextInvoiceSequence(
               docs.map((d) => d.number),
               prefix,
          ),
     )
}

/** What an invoice bills: these orders of the visit, with these totals, by whom */
export type InvoiceDraft = {
     organization: Organization
     outlet: Outlet
     session: TableSession
     orderIds: readonly number[]
     billKey: string
     totals: BillTotals
     discount: VisitBill['discount']
     /** Who took the payment: a name, and the staff member signed in with their PIN (else none) */
     by: string
     staff: number | null
     now: Date
}

export type SavedInvoice =
     { ok: true; invoice: Invoice } | { ok: false; error: 'alreadyPaid' | 'generic' }

/**
 * Saves a paid invoice (`INV-{CODE}-YYMM-NNNNN`), then `writePayments` (the payments ledger, and
 * anything else that must be saved with it), then marks its orders paid — **one database
 * transaction** (decided 2026-12-04): all saved, or none, so a failure half-way can never leave a
 * "paid" invoice with no payment. The same orders are never billed twice (`billKey` is unique): a
 * second tap, a second cashier or a second bank confirmation gets `alreadyPaid`. Used by the
 * counter (payBill) and by online payments (online/server/settle.ts). tok-scan's server writes it
 * (nobody can create invoices or payments through the API): the caller checked who may pay.
 */
export async function saveInvoice(
     payload: Payload,
     draft: InvoiceDraft,
     writePayments: (invoice: Invoice, req: Partial<PayloadRequest> | undefined) => Promise<void>,
): Promise<SavedInvoice> {
     const { organization, outlet, session, orderIds, billKey, totals, discount, now } = draft
     const alreadyBilled = async () =>
          (
               await payload.count({
                    collection: 'invoices',
                    where: { tenant: { equals: organization.id }, billKey: { equals: billKey } },
                    overrideAccess: true,
               })
          ).totalDocs > 0
     if (await alreadyBilled()) return { ok: false, error: 'alreadyPaid' }

     const at = now.toISOString()
     const rate = await exchangeRateNow(payload, outlet)
     for (let attempt = 0; attempt < 3; attempt++) {
          const transactionID = await payload.db.beginTransaction()
          const req = transactionID != null ? { transactionID } : undefined
          try {
               const invoice = await payload.create({
                    collection: 'invoices',
                    data: {
                         tenant: organization.id,
                         outlet: outlet.id,
                         table: session.table,
                         session: session.id,
                         orders: [...orderIds],
                         billKey,
                         status: 'paid',
                         ...totals,
                         discountPercent: discount?.percent ?? 0,
                         discountReason: discount?.reason ?? null,
                         discountApprovedBy: discount?.approvedBy ?? null,
                         paid: totals.total,
                         refunded: 0,
                         exchangeRate: rate,
                         totalKhr: rate ? usdToKhr(totals.total, rate) : 0,
                         number: await nextInvoiceNumber(payload, organization, now),
                         issuedAt: at,
                         paidAt: at,
                         by: draft.by,
                         staff: draft.staff,
                    },
                    depth: 0,
                    overrideAccess: true,
                    req,
               })
               await writePayments(invoice, req)
               await markOrdersPaid(payload, orderIds, at, req)
               if (transactionID != null) await payload.db.commitTransaction(transactionID)
               // Saved for good: the restaurant's Telegram group hears of it (never waited for)
               inBackground(() => alertBillPaid(payload, organization, outlet, invoice))
               return { ok: true, invoice }
          } catch (error) {
               // Nothing of this attempt is kept
               if (transactionID != null) await payload.db.rollbackTransaction(transactionID)
               // Same orders billed meanwhile → already paid; same number taken → try the next one
               if (await alreadyBilled()) return { ok: false, error: 'alreadyPaid' }
               if (attempt === 2) {
                    payload.logger.error({ err: error, msg: 'Billing: saving a payment failed' })
               }
          }
     }
     return { ok: false, error: 'generic' }
}
