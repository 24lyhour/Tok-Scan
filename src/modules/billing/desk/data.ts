import 'server-only'

import type { Where } from 'payload'

import { exchangeRateNow } from '@/modules/payment-methods'
import { loadOutletOrders, type StaffOrder } from '@/modules/ordering'
import { isEarlierVisit, startOfRestaurantDay } from '@/modules/ordering/rules'
import type { OrgContext } from '@/modules/tenancy'
import { businessDayStart, shiftsFor } from '@/modules/tenancy/rules'
import type { Locale } from '@/shared/i18n/locales'
import { relationId } from '@/shared/lib/payload'

import type { OrderStatus } from '@/modules/ordering/rules'

import type { StaffPayMethod } from '@/modules/payment-methods/rules'

import type { InvoiceStatus } from '../collections/invoices/constants'
import type { PaymentMethod } from '../collections/payments/constants'
import type { BillLine, BillTotals } from '../logic/bill'
import { refundableLeft } from '../logic/refund'
import { findPendingCheckout } from '../online/server/checkout'
import { loadVisitBill } from '../server/bill'

/** Orders' totals added up, to the cent */
const sumTotals = (orders: readonly { total: number }[]) =>
     Math.round(orders.reduce((sum, o) => sum + o.total, 0) * 100) / 100

/** A table with an open visit, in the POS "Active tables" list */
export type DeskTable = {
     sessionId: number
     /** 0 for a takeaway */
     tableId: number
     label: string
     /** No table: "Takeaway #0007" (its first order's last 4 digits) */
     takeaway: boolean
     /** No table, but eats here (the New sale Dining tab): "Dining #0007" */
     eatIn: boolean
     /** No table: the guest's name or number ("Dara", "No. 12"); '' when none */
     guestTag: string
     short: string
     /** No table, paid first: the kitchen is still on it (it closes once served) */
     prepaid: boolean
     requested: boolean
     /** How the guest will pay the staff member (their choice on the phone) */
     requestedWith: StaffPayMethod | null
     startedAt: string
     orders: number
     /** Its running bill (every order not cancelled) */
     total: number
     /**
      * Left open from an earlier business day (started before today's first shift, no order
      * since): on the POS under "Earlier days", not Dining / Takeaway
      */
     earlier: boolean
}

/** A table with nobody at it: staff can start a new order there (walk-ins) */
export type FreeTable = { tableId: number; label: string }

/**
 * A table with a visit left open from an earlier business day and none today: free for new guests,
 * the old bill waits under Earlier days until it is charged or cancelled. Its latest such visit.
 */
export type HeldTable = FreeTable & { sessionId: number; startedAt: string }

/** The chosen table's bill */
export type DeskBill = {
     sessionId: number
     /** 0 for a takeaway */
     tableId: number
     label: string
     /** No table (paid first) */
     takeaway: boolean
     /** No table, but eats here (the New sale Dining tab) */
     eatIn: boolean
     /** No table: the guest's name or number; '' when none */
     guestTag: string
     short: string
     /** No table, paid first: the kitchen is still on it (it closes once served) */
     prepaid: boolean
     /** Its orders are paid first (no table, or a pay-first branch's QR orders) */
     payFirst: boolean
     requested: boolean
     /** How the guest will pay the staff member (their choice on the phone) */
     requestedWith: StaffPayMethod | null
     startedAt: string
     /** Its orders not paid yet (each can be voided) */
     orders: { id: number; number: string; status: OrderStatus; total: number }[]
     lines: BillLine[]
     totals: BillTotals
     /** The visit's discount: %, why, who approved it */
     discount: { percent: number; reason: string; approvedBy: string } | null
     state: 'ok' | 'inProgress' | 'empty'
     /**
      * An ABA payment still open for this bill (the guest's on their phone, or the counter's QR):
      * the bill is locked meanwhile, as the server refuses any change (`onlinePending`)
      */
     onlinePending: { source: 'guest' | 'counter'; amount: number; expiresAt: string } | null
     /** Orders of this visit already paid (a guest who paid first): shown, not charged again */
     paid: { id: number; number: string; total: number; invoice: string }[]
}

export type PaidInvoice = {
     number: string
     /** The table's label; '' with no table */
     label: string
     /** No table, but the guest ate here (New sale Dining): "Dining", not "Takeaway" */
     eatIn: boolean
     total: number
     /** How it was paid, in order (more than one: a split payment) */
     methods: PaymentMethod[]
     paidAt: string
     status: InvoiceStatus
     refunded: number
     /** Its payments (one, or each part of a split payment), and what can still be refunded on each */
     payments: {
          id: number
          number: string
          method: PaymentMethod
          amount: number
          refundable: number
     }[]
     /** Cash: what was handed over and the change given back, dollars and Riel */
     cash: { received: number; receivedKhr: number; change: number; changeKhr: number } | null
}

type Ctx = Pick<OrgContext, 'payload' | 'user' | 'organization' | 'outlet'> &
     Partial<Pick<OrgContext, 'member' | 'can'>>

/**
 * A cashier sees only what they took (decided 2026-12-04): their invoices, payments and refunds.
 * The owner and managers see the whole branch.
 */
export const onlyMine = ({ member, can }: Ctx): Where =>
     member && can && !can.viewReports ? { staff: { equals: member.id } } : {}

const readAsOf = ({ user }: Ctx) => ({ user, overrideAccess: false }) as const
const scopeOf = ({ organization, outlet }: Ctx) => ({
     tenant: { equals: organization.id },
     outlet: { equals: outlet.id },
})

/** An open ABA payment, as the POS shows it */
const pendingOf = (
     c: Awaited<ReturnType<typeof findPendingCheckout>>,
): DeskBill['onlinePending'] =>
     c ? { source: c.source ?? 'guest', amount: c.amount, expiresAt: c.expiresAt } : null

/**
 * Of these visits, the ones with no table where the guest ate here (the New sale Dining tab): their
 * invoices say "Dining", not "Takeaway"
 */
async function eatInVisits(ctx: Ctx, sessionIds: (number | null | undefined)[]) {
     const ids = [...new Set(sessionIds.filter((id): id is number => Boolean(id)))]
     if (!ids.length) return new Set<number>()
     const { docs } = await ctx.payload.find({
          collection: 'table-sessions',
          where: {
               ...scopeOf(ctx),
               id: { in: ids },
               type: { equals: 'dine_in' },
               table: { exists: false },
          },
          select: { type: true },
          pagination: false,
          depth: 0,
          ...readAsOf(ctx),
     })
     return new Set(docs.map((d) => d.id))
}

/** The branch's tables by id → label (inactive ones too: old visits and invoices name them) */
async function loadTables(ctx: Ctx) {
     const { docs } = await ctx.payload.find({
          collection: 'tables',
          where: { outlet: { equals: ctx.outlet.id } },
          select: { label: true, number: true, active: true },
          sort: 'number',
          pagination: false,
          depth: 0,
          ...readAsOf(ctx),
     })
     return docs
}

/**
 * The POS register (Module 7, guide p.14, decision #43): the branch's open visits — bill
 * requested first, then the longest seated — the free tables, and the chosen ticket: `visit`, or
 * `table` (its open visit, else the free table itself — no bill yet); nothing chosen = a new sale
 * with no table. Read as the signed-in person (access rules apply).
 */
export async function loadPos(
     ctx: Ctx,
     pick: { visit: number | null; table: number | null },
     locale: Locale,
): Promise<{
     tables: DeskTable[]
     free: FreeTable[]
     held: HeldTable[]
     bill: DeskBill | null
     /** The chosen table when it has no open visit */
     freeTable: FreeTable | null
     rate: number
}> {
     const { payload, organization, outlet } = ctx
     const readAs = readAsOf(ctx)
     const scope = scopeOf(ctx)
     const [sessions, tables] = await Promise.all([
          payload.find({
               collection: 'table-sessions',
               where: { ...scope, status: { not_equals: 'closed' } },
               sort: 'startedAt',
               pagination: false,
               depth: 0,
               ...readAs,
          }),
          loadTables(ctx),
     ])
     const labelOf = new Map(tables.map((t) => [t.id, t.label]))
     const label = (table: Parameters<typeof relationId>[0]) =>
          labelOf.get(relationId(table) ?? 0) ?? ''

     const ids = sessions.docs.map((s) => s.id)
     const orders = ids.length
          ? await payload.find({
                 collection: 'orders',
                 where: {
                      ...scope,
                      session: { in: ids },
                      status: { not_equals: 'cancelled' },
                 },
                 select: {
                      session: true,
                      total: true,
                      number: true,
                      paidAt: true,
                      placedAt: true,
                      guestTag: true,
                 },
                 sort: 'placedAt',
                 pagination: false,
                 depth: 0,
                 ...readAs,
            })
          : null
     const ofSession = (id: number) =>
          (orders?.docs ?? []).filter((o) => relationId(o.session) === id)

     const isTakeaway = (s: (typeof sessions.docs)[number]) =>
          s.type === 'takeaway' || relationId(s.table) == null
     // No table, but the guest eats here (the New sale Dining tab)
     const isEatIn = (s: (typeof sessions.docs)[number]) =>
          relationId(s.table) == null && s.type === 'dine_in'
     const shortOf = (id: number) => ofSession(id)[0]?.number.slice(-4) ?? ''
     // Today's business day began at the first shift's start (Phnom Penh)
     const dayStart = businessDayStart(Date.now(), shiftsFor(organization, outlet))
     const isEarlier = (s: (typeof sessions.docs)[number]) =>
          isEarlierVisit(
               s.startedAt,
               ofSession(s.id).map((o) => o.placedAt),
               dayStart,
          )

     const list: DeskTable[] = sessions.docs
          .map((s) => ({
               sessionId: s.id,
               tableId: relationId(s.table) ?? 0,
               label: label(s.table),
               takeaway: isTakeaway(s),
               eatIn: isEatIn(s),
               guestTag: ofSession(s.id).find((o) => o.guestTag)?.guestTag ?? '',
               short: shortOf(s.id),
               prepaid:
                    isTakeaway(s) &&
                    ofSession(s.id).length > 0 &&
                    ofSession(s.id).every((o) => Boolean(o.paidAt)),
               requested: s.status === 'awaiting_payment',
               requestedWith: s.status === 'awaiting_payment' ? (s.billMethod ?? null) : null,
               startedAt: s.startedAt,
               orders: ofSession(s.id).length,
               // What is still to pay (a guest who paid first: only what was added since);
               // all paid: what was paid
               total: sumTotals(
                    ofSession(s.id).some((o) => !o.paidAt)
                         ? ofSession(s.id).filter((o) => !o.paidAt)
                         : ofSession(s.id),
               ),
               earlier: isEarlier(s),
          }))
          .sort((a, b) => Number(b.requested) - Number(a.requested))
     const busy = new Set(list.filter((t) => !t.takeaway).map((t) => t.tableId))
     // A table busy only with a visit from an earlier day is free for new guests (decided
     // 2026-12-04): the old bill waits under Earlier days, never mixed with theirs
     const today = new Set(list.filter((t) => !t.takeaway && !t.earlier).map((t) => t.tableId))
     const free: FreeTable[] = tables
          .filter((t) => t.active !== false && !today.has(t.id))
          .map((t) => ({ tableId: t.id, label: t.label }))
     // …and is named under Dining, to settle that old bill
     const held: HeldTable[] = tables.flatMap((t) => {
          if (t.active === false || !busy.has(t.id) || today.has(t.id)) return []
          const latest = list
               .filter((v) => !v.takeaway && v.tableId === t.id)
               .sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0]
          return latest
               ? [
                      {
                           tableId: t.id,
                           label: t.label,
                           sessionId: latest.sessionId,
                           startedAt: latest.startedAt,
                      },
                 ]
               : []
     })

     // A table picked: its visit of today, the newest (an earlier day's one is opened by its id)
     const chosen =
          sessions.docs.find((s) => s.id === pick.visit) ??
          (pick.visit === null && pick.table !== null
               ? [...sessions.docs]
                      .reverse()
                      .find((s) => relationId(s.table) === pick.table && !isEarlier(s))
               : undefined) ??
          null
     const freeTable =
          chosen || pick.visit !== null
               ? null
               : (free.find((t) => t.tableId === pick.table) ?? null)

     let bill: DeskBill | null = null
     if (chosen) {
          const visitBill = await loadVisitBill(
               payload,
               { organizationId: organization.id, outletId: outlet.id },
               chosen,
               locale,
               readAs,
          )
          bill = {
               sessionId: chosen.id,
               tableId: relationId(chosen.table) ?? 0,
               label: label(chosen.table),
               takeaway: isTakeaway(chosen),
               eatIn: isEatIn(chosen),
               guestTag: visitBill.orders.find((o) => o.guestTag)?.guestTag ?? '',
               short: visitBill.orders[0]?.number.slice(-4) ?? shortOf(chosen.id),
               prepaid: visitBill.prepaid,
               payFirst: visitBill.payFirst,
               requested: chosen.status === 'awaiting_payment',
               requestedWith:
                    chosen.status === 'awaiting_payment' ? (chosen.billMethod ?? null) : null,
               startedAt: chosen.startedAt,
               // Paid ones are off the bill (paid first, still cooking: a refund, not a void)
               orders: visitBill.orders
                    .filter(
                         (o) =>
                              o.status !== 'cancelled' &&
                              o.status !== 'completed' &&
                              !visitBill.paidOrders.has(o.id),
                    )
                    .map((o) => ({ id: o.id, number: o.number, status: o.status, total: o.total })),
               discount: visitBill.discount,
               lines: visitBill.lines,
               totals: visitBill.totals,
               state: visitBill.state,
               onlinePending: pendingOf(await findPendingCheckout(payload, chosen.id)),
               paid: visitBill.orders
                    .filter((o) => o.status !== 'cancelled' && visitBill.paidOrders.has(o.id))
                    .map((o) => ({
                         id: o.id,
                         number: o.number,
                         total: o.total,
                         invoice:
                              visitBill.invoices.find((inv) =>
                                   (inv.orders ?? []).some((x) => relationId(x) === o.id),
                              )?.number ?? '',
                    })),
          }
     }
     return {
          tables: list,
          free,
          held,
          bill,
          freeTable,
          rate: await exchangeRateNow(payload, outlet),
     }
}

/** Billing (Module 3): today's paid invoices, newest first, with what can still be refunded */
export async function loadPaidToday(ctx: Ctx): Promise<PaidInvoice[]> {
     const { payload } = ctx
     const readAs = readAsOf(ctx)
     const scope = scopeOf(ctx)
     const [invoices, tables] = await Promise.all([
          payload.find({
               collection: 'invoices',
               where: {
                    ...scope,
                    ...onlyMine(ctx),
                    status: { in: ['paid', 'refunded'] },
                    paidAt: { greater_than_equal: startOfRestaurantDay().toISOString() },
               },
               sort: '-paidAt',
               pagination: false,
               depth: 0,
               ...readAs,
          }),
          loadTables(ctx),
     ])
     const labelOf = new Map(tables.map((t) => [t.id, t.label]))
     const payments = invoices.docs.length
          ? await payload.find({
                 collection: 'payments',
                 where: { ...scope, invoice: { in: invoices.docs.map((i) => i.id) } },
                 select: {
                      invoice: true,
                      method: true,
                      number: true,
                      amount: true,
                      received: true,
                      change: true,
                      receivedKhr: true,
                      changeKhr: true,
                 },
                 pagination: false,
                 depth: 0,
                 ...readAs,
            })
          : null
     // Refunds are per payment (each part of a split payment on its own)
     const refunds = payments?.docs.length
          ? await payload.find({
                 collection: 'refunds',
                 where: { ...scope, payment: { in: payments.docs.map((p) => p.id) } },
                 select: { payment: true, amount: true },
                 pagination: false,
                 depth: 0,
                 ...readAs,
            })
          : null
     const refundedOf = (paymentId: number) =>
          (refunds?.docs ?? [])
               .filter((r) => relationId(r.payment) === paymentId)
               .reduce((sum, r) => sum + r.amount, 0)
     const paymentsOf = (invoiceId: number) =>
          (payments?.docs ?? [])
               .filter((p) => relationId(p.invoice) === invoiceId)
               .sort((a, b) => a.id - b.id)
     const eatIn = await eatInVisits(
          ctx,
          invoices.docs.filter((i) => !relationId(i.table)).map((i) => relationId(i.session)),
     )
     return invoices.docs.map((inv) => {
          const list = paymentsOf(inv.id)
          const payment = list.find((p) => p.method === 'cash')
          return {
               number: inv.number,
               label: labelOf.get(relationId(inv.table) ?? 0) ?? '',
               eatIn: eatIn.has(relationId(inv.session) ?? 0),
               total: inv.total,
               methods: list.map((p) => p.method),
               paidAt: inv.paidAt ?? inv.issuedAt,
               status: inv.status,
               refunded: inv.refunded ?? 0,
               payments: list.map((p) => ({
                    id: p.id,
                    number: p.number,
                    method: p.method,
                    amount: p.amount,
                    refundable: refundableLeft(p.amount, refundedOf(p.id)),
               })),
               cash: payment
                    ? {
                           received: payment.received ?? payment.amount,
                           receivedKhr: payment.receivedKhr ?? 0,
                           change: payment.change ?? 0,
                           changeKhr: payment.changeKhr ?? 0,
                      }
                    : null,
          }
     })
}

/** One line of the counter's payments ledger: a payment, or a refund (its own entry) */
export type LedgerRow = {
     /** "p12" / "r5" */
     key: string
     kind: 'payment' | 'refund'
     /** TXN-… / RFD-… */
     number: string
     invoice: string
     /** The table's label; '' with no table */
     label: string
     /** No table, but the guest ate here (New sale Dining) */
     eatIn: boolean
     method: PaymentMethod
     reference: string
     /** A refund is negative */
     amount: number
     /** A payment: paid, or (partly) refunded since; a refund: refund */
     status: 'paid' | 'refunded' | 'partlyRefunded' | 'refund'
     by: string
     /** Refunds: who approved it */
     approvedBy: string
     at: string
}

/**
 * The counter's Transactions tab (decided 2026-12-04, guide p.12): today's payments and refunds at
 * this branch, newest first — a ledger: a payment is never changed, a refund is its own entry.
 */
export async function loadLedgerToday(ctx: Ctx): Promise<LedgerRow[]> {
     const { payload } = ctx
     const readAs = readAsOf(ctx)
     const scope = scopeOf(ctx)
     const since = { greater_than_equal: startOfRestaurantDay().toISOString() }
     const [payments, refunds, tables] = await Promise.all([
          payload.find({
               collection: 'payments',
               where: { ...scope, ...onlyMine(ctx), at: since },
               sort: '-at',
               pagination: false,
               depth: 0,
               ...readAs,
          }),
          payload.find({
               collection: 'refunds',
               where: { ...scope, ...onlyMine(ctx), at: since },
               sort: '-at',
               pagination: false,
               depth: 0,
               ...readAs,
          }),
          loadTables(ctx),
     ])
     const invoiceIds = [
          ...new Set(
               [...payments.docs, ...refunds.docs].flatMap((d) => relationId(d.invoice) ?? []),
          ),
     ]
     const invoices = invoiceIds.length
          ? await payload.find({
                 collection: 'invoices',
                 where: { ...scope, id: { in: invoiceIds } },
                 select: { number: true, table: true, session: true, status: true, refunded: true },
                 pagination: false,
                 depth: 0,
                 ...readAs,
            })
          : null
     const invoiceOf = new Map((invoices?.docs ?? []).map((i) => [i.id, i]))
     const labelOf = new Map(tables.map((t) => [t.id, t.label]))
     const eatIn = await eatInVisits(
          ctx,
          (invoices?.docs ?? [])
               .filter((i) => !relationId(i.table))
               .map((i) => relationId(i.session)),
     )
     const about = (invoiceId: number | null | undefined) => {
          const inv = invoiceOf.get(invoiceId ?? 0)
          return {
               invoice: inv?.number ?? '',
               label: labelOf.get(relationId(inv?.table) ?? 0) ?? '',
               eatIn: eatIn.has(relationId(inv?.session) ?? 0),
               status: inv?.status,
               refunded: inv?.refunded ?? 0,
          }
     }
     const rows: LedgerRow[] = [
          ...payments.docs.map((p): LedgerRow => {
               const inv = about(relationId(p.invoice))
               return {
                    key: `p${p.id}`,
                    kind: 'payment',
                    number: p.number,
                    invoice: inv.invoice,
                    label: inv.label,
                    eatIn: inv.eatIn,
                    method: p.method,
                    reference: p.reference ?? '',
                    amount: p.amount,
                    // Its own refunds (a split payment's parts are refunded one by one)
                    status: (() => {
                         const back = refunds.docs
                              .filter((r) => relationId(r.payment) === p.id)
                              .reduce((sum, r) => sum + r.amount, 0)
                         if (back <= 0) return inv.status === 'refunded' ? 'refunded' : 'paid'
                         return back >= p.amount - 0.005 ? 'refunded' : 'partlyRefunded'
                    })(),
                    by: p.by,
                    approvedBy: '',
                    at: p.at,
               }
          }),
          ...refunds.docs.map((r): LedgerRow => {
               const inv = about(relationId(r.invoice))
               return {
                    key: `r${r.id}`,
                    kind: 'refund',
                    number: r.number,
                    invoice: inv.invoice,
                    label: inv.label,
                    eatIn: inv.eatIn,
                    method: r.method,
                    reference: r.note ?? '',
                    amount: -r.amount,
                    status: 'refund',
                    by: r.by,
                    approvedBy: r.approvedBy,
                    at: r.at,
               }
          }),
     ]
     return rows.sort((a, b) => b.at.localeCompare(a.at))
}

/** An order in the POS Orders panel: what it is, where, and what can be done with it */
export type PosOrderRow = Pick<
     StaffOrder,
     | 'id'
     | 'number'
     | 'short'
     | 'takeaway'
     | 'eatIn'
     | 'status'
     | 'source'
     | 'items'
     | 'itemCount'
     | 'total'
     | 'placedAt'
     | 'note'
     | 'guestTag'
     | 'payFirst'
     | 'paidAt'
> & {
     /** The table's label; '' with no table */
     label: string
     /** Its visit, while it is still open on the POS (Open bill) */
     openVisit: number | null
     /** Its invoice once paid (Receipt) */
     invoice: string | null
}

/**
 * The POS Orders panel (decided 2026-12-04): today's orders at this branch, newest first — each
 * with its table (or Takeaway / Dine-in), status, dishes and total, and what can be done with it:
 * Open bill while its visit is open and it isn't paid, Receipt once paid. Read as the signed-in
 * person (access rules apply).
 */
export async function loadPosOrders(ctx: Ctx, locale: Locale): Promise<PosOrderRow[]> {
     const { payload, user, organization, outlet } = ctx
     const [{ orders, sessions }, tables] = await Promise.all([
          loadOutletOrders(payload, user, outlet.id, locale, shiftsFor(organization, outlet)),
          loadTables(ctx),
     ])
     const labelOf = new Map(tables.map((t) => [t.id, t.label]))
     const open = new Set(sessions.map((s) => s.id))
     const paidIds = orders.filter((o) => o.paidAt).map((o) => o.id)
     const invoices = paidIds.length
          ? await payload.find({
                 collection: 'invoices',
                 where: {
                      ...scopeOf(ctx),
                      orders: { in: paidIds },
                      status: { in: ['paid', 'refunded'] },
                 },
                 select: { number: true, orders: true },
                 pagination: false,
                 depth: 0,
                 ...readAsOf(ctx),
            })
          : null
     const invoiceOf = new Map<number, string>()
     for (const inv of invoices?.docs ?? []) {
          for (const o of inv.orders ?? []) {
               const id = relationId(o)
               if (id) invoiceOf.set(id, inv.number)
          }
     }
     return orders.map((o) => ({
          id: o.id,
          number: o.number,
          short: o.short,
          takeaway: o.takeaway,
          eatIn: o.eatIn,
          status: o.status,
          source: o.source,
          items: o.items,
          itemCount: o.itemCount,
          total: o.total,
          placedAt: o.placedAt,
          note: o.note,
          guestTag: o.guestTag,
          payFirst: o.payFirst,
          paidAt: o.paidAt,
          label: labelOf.get(o.tableId) ?? '',
          openVisit: !o.paidAt && open.has(o.sessionId) ? o.sessionId : null,
          invoice: invoiceOf.get(o.id) ?? null,
     }))
}
