import 'server-only'

import { randomBytes } from 'node:crypto'

import { closeVisit } from '@/modules/ordering'
import type { OrgContext } from '@/modules/tenancy'
import type { Invoice, TableSession } from '@/payload-types'
import { usdToKhr } from '@/shared/i18n/format'
import type { Locale } from '@/shared/i18n/locales'

import { billKeyOf, billTotals, cashChange } from '../logic/bill'
import {
     invoiceMonth,
     invoiceNumber,
     invoicePrefix,
     nextInvoiceSequence,
     transactionNumber,
} from '../logic/numbers'
import type { BillingErrorCode } from '../validation/errors'
import { loadVisitBill } from './bill'
import { findOpenDrawer } from './drawer'

export type CashResult =
     { ok: true; invoice: string; change: number } | { ok: false; error: BillingErrorCode }

type Payer = Pick<OrgContext, 'payload' | 'user' | 'organization' | 'outlet' | 'member'>

/** The month's next invoice number of this restaurant (numbers are zero-padded: text order works) */
async function nextInvoiceNumber({ payload, organization }: Payer, now: Date) {
     const prefix = invoicePrefix(organization.code, invoiceMonth(now))
     const { docs } = await payload.find({
          collection: 'invoices',
          where: { tenant: { equals: organization.id }, number: { contains: prefix } },
          select: { number: true },
          sort: '-number',
          limit: 1,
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

/**
 * "Confirm cash" (Module 3 spec §1–2), for a payer already allowed to take payments: bills the
 * visit's served orders not paid yet — refused while an order is still in progress, when too
 * little cash was received, or when the branch's cash drawer isn't open (§4). Saves the invoice
 * (Paid) and the payment (the ledger, into the open drawer), then closes the visit: its served
 * orders become Completed and the table is free. The same orders are never billed twice
 * (`billKey` is unique): a second tap, or a second cashier, gets "already paid".
 */
export async function payCash(
     payer: Payer,
     session: TableSession,
     received: number,
     locale: Locale,
): Promise<CashResult> {
     const { payload, user, organization, outlet, member } = payer
     const bill = await loadVisitBill(
          payload,
          { organizationId: organization.id, outletId: outlet.id },
          session,
          locale,
          { user, overrideAccess: false },
     )
     if (bill.state === 'inProgress') return { ok: false, error: 'notReady' }
     if (bill.state === 'empty') {
          return { ok: false, error: bill.invoices.length ? 'alreadyPaid' : 'nothingToPay' }
     }
     // Exactly the served orders (the shown running bill is the same once nothing is in progress)
     const totals = billTotals(bill.billable)
     const change = cashChange(totals.total, received)
     if (change === null) return { ok: false, error: 'notEnough' }
     // Cash goes into the branch's open drawer (Module 3 spec §4)
     const drawer = await findOpenDrawer(
          payload,
          { organizationId: organization.id, outletId: outlet.id },
          { overrideAccess: true },
     )
     if (!drawer) return { ok: false, error: 'drawerClosed' }

     const billKey = billKeyOf(bill.billable.map((o) => o.id))
     const alreadyBilled = async () =>
          (
               await payload.count({
                    collection: 'invoices',
                    where: { tenant: { equals: organization.id }, billKey: { equals: billKey } },
                    overrideAccess: true,
               })
          ).totalDocs > 0
     if (await alreadyBilled()) return { ok: false, error: 'alreadyPaid' }

     const now = new Date()
     const at = now.toISOString()
     const by = member?.name ?? (user.name?.trim() || user.email)
     const staff = member?.id ?? null
     const rate = outlet.currency?.exchangeRate ?? 0

     // Written by tok-scan's server (nobody can create invoices or payments through the API) —
     // after the caller checked that this person may take payments
     let invoice: Invoice | null = null
     for (let attempt = 0; attempt < 3 && !invoice; attempt++) {
          try {
               invoice = await payload.create({
                    collection: 'invoices',
                    data: {
                         tenant: organization.id,
                         outlet: outlet.id,
                         table: session.table,
                         session: session.id,
                         orders: bill.billable.map((o) => o.id),
                         billKey,
                         status: 'paid',
                         ...totals,
                         discount: 0,
                         paid: totals.total,
                         exchangeRate: rate,
                         totalKhr: rate ? usdToKhr(totals.total, rate) : 0,
                         number: await nextInvoiceNumber(payer, now),
                         issuedAt: at,
                         paidAt: at,
                         by,
                         staff,
                    },
                    depth: 0,
                    overrideAccess: true,
               })
          } catch (error) {
               // Same orders billed meanwhile → already paid; same number taken → try the next one
               if (await alreadyBilled()) return { ok: false, error: 'alreadyPaid' }
               if (attempt === 2) {
                    payload.logger.error({ err: error, msg: 'Billing: saving an invoice failed' })
                    return { ok: false, error: 'generic' }
               }
          }
     }
     if (!invoice) return { ok: false, error: 'generic' }

     try {
          await payload.create({
               collection: 'payments',
               data: {
                    tenant: organization.id,
                    outlet: outlet.id,
                    invoice: invoice.id,
                    drawer: drawer.id,
                    number: transactionNumber(randomBytes(8)),
                    method: 'cash',
                    status: 'paid',
                    amount: totals.total,
                    received,
                    change,
                    at,
                    by,
                    staff,
               },
               depth: 0,
               overrideAccess: true,
          })
          // Paid in full: the visit ends (a new order that slipped in keeps it open — it is billed
          // on its own next)
          await closeVisit(payload, session, { by, staff, user, overrideAccess: false })
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Billing: recording a cash payment failed' })
          return { ok: false, error: 'generic' }
     }
     return { ok: true, invoice: invoice.number, change }
}
