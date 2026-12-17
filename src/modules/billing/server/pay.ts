import 'server-only'

import { randomBytes } from 'node:crypto'

import { exchangeRateNow } from '@/modules/payment-methods'
import { endPaidVisit } from '@/modules/ordering'
import type { OrgContext } from '@/modules/tenancy'
import type { TableSession } from '@/payload-types'
import type { Locale } from '@/shared/i18n/locales'

import type { CounterMethod } from '../collections/payments/constants'
import { billKeyOf, cashChange, type ChangeMode, splitChange, splitRemaining } from '../logic/bill'
import { transactionNumber } from '../logic/numbers'
import type { SplitPart } from '../validation/billing.schema'
import type { BillingErrorCode } from '../validation/errors'
import { loadVisitBill } from './bill'
import { findOpenDrawer, holderOf, loadDrawerActivity } from './drawer'
import { saveInvoice } from './invoice'
import { onlinePaymentPending } from '../online/server/checkout'
import { settleLeftCheckouts } from '../online/server/settle'

export type PayResult =
     | {
            ok: true
            invoice: string
            /** The change given back, in dollar notes and in Riel notes */
            change: { usd: number; khr: number }
       }
     | { ok: false; error: BillingErrorCode }

/**
 * How the guest pays at the counter: cash (dollars and / or Riel handed over, and how the change
 * goes back) or KHQR / card / other — after any split parts (KHQR / card / other, each with its
 * amount): the last payment pays what is left
 */
export type CounterPayment = { parts?: readonly SplitPart[] } & (
     | { method: 'cash'; received: number; receivedKhr: number; changeIn: ChangeMode }
     | { method: Exclude<CounterMethod, 'cash'>; reference: string }
)

type Payer = Pick<OrgContext, 'payload' | 'user' | 'organization' | 'outlet' | 'member'>

/**
 * "Confirm cash / KHQR / card / other" (Module 3 spec §1–2, §6), for a payer already allowed to
 * take payments: bills the visit's served orders not paid yet, less the visit's discount — refused
 * while an order is still in progress, when too little cash was received, or when cash is taken
 * with their own drawer closed (§4; a drawer per cashier). KHQR, card and other are confirmed by staff (they checked
 * the bank app or terminal). Refused while the guest is paying online (Module 4 §3). Saves the invoice (Paid) and the
 * payment (the ledger; cash into the open drawer), marks the orders paid, then closes the visit:
 * its served orders become Completed and the table is free. Invoice, payment and paid orders are
 * one database transaction: all saved, or none. An order with no table (counter) pays
 * first: billed while still in the kitchen, its visit stays open and closes by itself once it is
 * served (ordering's moveOrder). The same orders are never billed twice
 * (`billKey` is unique): a second tap, or a second cashier, gets "already paid".
 */
export async function payBill(
     payer: Payer,
     session: TableSession,
     payment: CounterPayment,
     locale: Locale,
     /**
      * A sale the POS made with no internet, sent now: paid at the time it was sold, and the
      * Riel change was handed over already (not checked against the drawer), at the exchange
      * rate the POS used. A table paid offline names the `total` the guest paid: a bill that
      * isn't that now (it changed online meanwhile) is refused (`billChanged`)
      */
     offline?: { at: Date; rate: number; total?: number },
): Promise<PayResult> {
     const { payload, user, organization, outlet, member } = payer
     // An ABA QR paid at the last second but never confirmed: billed first, so never paid twice
     await settleLeftCheckouts(payload, session.id)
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
     // Exactly the served orders (no table: every order not cancelled), with the visit's discount
     // (the shown running bill is the same once nothing is in progress)
     const totals = bill.payTotals
     if (offline?.total !== undefined && Math.abs(totals.total - offline.total) >= 0.005) {
          return { ok: false, error: 'billChanged' }
     }
     // Split payment: the parts first, the last payment pays what is left (all of it with none)
     const parts = payment.parts ?? []
     const last = parts.length ? splitRemaining(totals.total, parts) : totals.total
     if (last === null) return { ok: false, error: 'amountInvalid' }
     const rate = offline?.rate ?? (await exchangeRateNow(payload, outlet))
     const cash = payment.method === 'cash'
     // No rate set: Riel can't be taken
     if (cash && payment.receivedKhr > 0 && rate <= 0) return { ok: false, error: 'amountInvalid' }
     const owed = cash
          ? cashChange(last, { usd: payment.received, khr: payment.receivedKhr }, rate)
          : 0
     if (owed === null) return { ok: false, error: 'notEnough' }
     const change = cash ? splitChange(owed, rate, payment.changeIn) : { usd: 0, khr: 0 }
     if (payment.method === 'other' && !payment.reference) {
          return { ok: false, error: 'referenceRequired' }
     }
     // Cash goes into the branch's open drawer (Module 3 spec §4)
     const scope = { organizationId: organization.id, outletId: outlet.id }
     // Their own drawer (a drawer per cashier, decided 2026-12-04)
     const drawer = cash
          ? await findOpenDrawer(payload, scope, { overrideAccess: true }, holderOf(payer))
          : null
     if (cash && !drawer) return { ok: false, error: 'drawerClosed' }
     // Change in Riel: only the Riel the drawer holds (with what the guest just handed over)
     if (drawer && change.khr > 0 && cash && !offline) {
          const { totals: held } = await loadDrawerActivity(payload, scope, drawer, {
               overrideAccess: true,
          })
          if (change.khr > held.khr.expected + payment.receivedKhr) {
               return { ok: false, error: 'notEnoughRiel' }
          }
     }

     // The guest is paying this visit online (ABA): never take the money twice
     if (await onlinePaymentPending(payload, session.id))
          return { ok: false, error: 'onlinePending' }

     const now = offline?.at ?? new Date()
     const at = now.toISOString()
     const by = member?.name ?? (user.name?.trim() || user.email)
     const staff = member?.id ?? null
     const orderIds = bill.billable.map((o) => o.id)
     const base = { tenant: organization.id, outlet: outlet.id, at, by, staff }

     const saved = await saveInvoice(
          payload,
          {
               organization,
               outlet,
               session,
               orderIds,
               billKey: billKeyOf(orderIds),
               totals,
               discount: bill.discount,
               by,
               staff,
               now,
          },
          async (invoice, req) => {
               // Split: one payment per part (each refundable on its own), in the order added
               for (const part of parts) {
                    await payload.create({
                         collection: 'payments',
                         data: {
                              ...base,
                              invoice: invoice.id,
                              drawer: null,
                              number: transactionNumber(randomBytes(8)),
                              method: part.method,
                              status: 'paid',
                              amount: part.amount,
                              reference: part.reference || null,
                         },
                         depth: 0,
                         overrideAccess: true,
                         req,
                    })
               }
               await payload.create({
                    collection: 'payments',
                    data: {
                         ...base,
                         invoice: invoice.id,
                         drawer: drawer?.id ?? null,
                         number: transactionNumber(randomBytes(8)),
                         method: payment.method,
                         status: 'paid',
                         amount: last,
                         // Cash: the notes in and out, per currency (change = dollars given back)
                         ...(payment.method === 'cash'
                              ? {
                                     received: payment.received,
                                     change: change.usd,
                                     receivedKhr: payment.receivedKhr,
                                     changeKhr: change.khr,
                                }
                              : { reference: payment.reference || null }),
                    },
                    depth: 0,
                    overrideAccess: true,
                    req,
               })
          },
     )
     if (!saved.ok) return saved

     // Paid in full: the visit ends (a new order that slipped in keeps it open — it is billed on
     // its own next; paid first, still in the kitchen: it ends once served). Best effort: the
     // money is saved; a visit left open shows Close on the POS (nothing left to pay)
     try {
          await endPaidVisit(payload, session, { by, staff, user, overrideAccess: false })
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Billing: closing a paid visit failed' })
     }
     return { ok: true, invoice: saved.invoice.number, change }
}
