import { Banknote, ChevronRight, Plus } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'

import { TranslationsProvider } from '@/i18n/provider'
import { getNamespace } from '@/i18n/messages'
import { getTranslations } from '@/i18n/server'
import { loadOrderPad, OrderPad } from '@/modules/ordering'
import { usesKitchen } from '@/modules/ordering/rules'
import { getOrgContext } from '@/modules/tenancy'
import { LiveRefresh } from '@/shared/components/live-refresh'
import { Note } from '@/shared/components/ui/note'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formatMoney, formatTime, interpolate, plural } from '@/shared/i18n/format'
import { clockAtRestaurant } from '@/shared/lib/time'

import { BillingTabs } from '../components/billing-tabs'
import { DrawerBar } from '../desk/components/drawer-bar'
import { loadPos } from '../desk/data'
import { CloseDrawerButton } from '../drawer/components/close-drawer-button'
import { DrawerLedger } from '../drawer/components/drawer-ledger'
import { MovementButton } from '../drawer/components/movement-button'
import { OpenDrawerButton } from '../drawer/components/open-drawer-button'
import { loadOpenDrawer } from '../drawer/data'
import { loadReceipt } from '../receipt/data'
import { isStarted } from '../logic/edit-bill'
import { CloseVisitButton } from './components/close-visit-button'
import { CancelBill } from './components/edit-bill'
import { MoveTable } from './components/move-table'
import { PosSheet } from './components/pos-sheet'
import { PaidSheet } from './components/paid-sheet'
import { PaySheet } from './components/pay-sheet'
import { PosFrame } from './components/pos-frame'
import { earlierDays, TablesStrip, TablesSummary, VisitList } from './components/tables-strip'
import { TicketDiscount, TicketHeader, TicketSent, TicketTotals } from './components/ticket'
import { posHref, posPanelOf } from './href'
import { visitName } from './name'

export async function posMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('billing')
     return { title: m.pos.metaTitle }
}

const idParam = (v: string | string[] | undefined) => {
     const n = Number(v)
     return Number.isInteger(n) && n > 0 ? n : null
}

/**
 * /pos — the Cashier POS as a register (Module 7, guide p.14, decision #43):
 *   - top: the tabs, the cash drawer, then the tables strip — New sale (no table), the open
 *     visits (bill requested first), the free tables;
 *   - left: the menu (categories, search, dishes); right: the ticket — whose it is, what was sent
 *     (each order can be voided 🛡, % Discount), the new items → "Send to kitchen"; with no table
 *     "Send & charge" (paid first); nothing new → the totals and "Charge $x";
 *   - a bill not paid yet (table or takeaway): − qty + right on each dish sent, then Save; or
 *     Cancel (the table is free again) — taking off what the kitchen started needs a reason + a
 *     manager's approval; a takeaway not paid is held from the kitchen, so never;
 *   - Charge opens Take payment over it (`pay=1`): Cash (keypad, change in USD + Riel) / KHQR /
 *     Card / Other; paid → "Paid" (`paid=INV-…`): the change, Print receipt (80 mm), Next sale;
 *   - Move table on a table's bill: to a free table, or onto guests (one bill);
 *   - Dining and Takeaway are one chip each in the strip: they open their list from the right
 *     (`panel=dining|takeaway`); visits left open from an earlier business day go under a red
 *     Earlier days chip (`panel=earlier`), never mixed with today's;
 *   - the drawer bar opens the cash drawer from the right (`panel=drawer`): its cards (dollars, Riel),
 *     Pay in / out, Close — the register stays where it was.
 * The owner, or staff who may take payments (Manager, Cashier); the menu and Send only for those
 * who may work orders. 🛡 actions ask a manager's PIN on a staff device. Updates every 10 s.
 */
export async function PosPage({
     searchParams,
}: {
     searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
     const ctx = await getOrgContext()
     if (ctx.staffMode && !ctx.member) redirect(APP_ROUTES.staffSignIn)
     if (!ctx.can.processPayments) {
          redirect(ctx.staffMode ? APP_ROUTES.myShift : APP_ROUTES.dashboard)
     }
     const { m, locale } = await getTranslations('billing')
     const copy = m.pos
     const ordering = getNamespace(locale, 'ordering')
     const params = await searchParams
     const visit = idParam(params.visit)
     const table = visit === null ? idParam(params.table) : null
     const panel = posPanelOf(params.panel)
     const paidNumber = typeof params.paid === 'string' ? params.paid : null
     const [{ tables, free, held, bill, freeTable, rate }, drawer, paid] = await Promise.all([
          loadPos(ctx, { visit, table }, locale),
          loadOpenDrawer(ctx),
          // Just paid: "Paid" with the change and Print receipt
          paidNumber ? loadReceipt(ctx, paidNumber, locale) : null,
     ])
     // The ticket: a bill, a free table, or a new sale with no table
     const tableId = bill ? (bill.takeaway ? null : bill.tableId) : (freeTable?.tableId ?? null)
     const newSale = !bill && !freeTable
     const pad = ctx.can.workOrders ? await loadOrderPad(ctx, tableId) : null
     const name = bill
          ? visitName(bill, m)
          : freeTable
            ? interpolate(m.desk.table, { label: freeTable.label })
            : copy.newSale
     const since = (iso: string) =>
          interpolate(copy.since, {
               time: formatTime(clockAtRestaurant(new Date(iso)).time, locale),
          })

     const header = bill ? (
          <TicketHeader
               tag={bill.takeaway ? copy.takeawayTag : bill.label}
               name={name}
               sub={since(bill.startedAt)}
               requested={bill.requested}
               requestedLabel={m.desk.requested}
               discount={
                    bill.state !== 'empty' && !bill.prepaid ? (
                         <>
                              {/* A table's bill not paid yet: to another table, or onto guests */}
                              {!bill.takeaway && (
                                   <MoveTable
                                        sessionId={bill.sessionId}
                                        name={name}
                                        free={free.filter((t) => t.tableId !== bill.tableId)}
                                        seated={tables
                                             .filter(
                                                  (t) =>
                                                       !t.takeaway &&
                                                       !t.earlier &&
                                                       t.sessionId !== bill.sessionId &&
                                                       t.tableId !== bill.tableId,
                                             )
                                             .map((t) => ({
                                                  tableId: t.tableId,
                                                  label: t.label,
                                                  total: t.total,
                                             }))}
                                   />
                              )}
                              <TicketDiscount bill={bill} staffMode={ctx.staffMode} />
                         </>
                    ) : undefined
               }
          />
     ) : freeTable ? (
          <TicketHeader tag={freeTable.label} name={name} sub={copy.freeHint} tone="free" />
     ) : (
          <TicketHeader
               tag={<Plus aria-hidden className="size-5" />}
               name={name}
               sub={copy.newSaleHint}
          />
     )
     // A bill not paid yet (table or takeaway): − qty + on what was sent, or Cancel it all
     const editable = Boolean(bill && !bill.prepaid && bill.orders.length > 0)
     const ticketTop = (
          <>
               {header}
               {bill && (
                    <TicketSent
                         bill={bill}
                         staffMode={ctx.staffMode}
                         copy={m.desk}
                         statusName={(s) => ordering.staff.status[s]}
                         editable={editable}
                    />
               )}
          </>
     )
     // A bill not paid yet (table or takeaway): Cancel it all
     const cancelBill =
          bill && editable ? (
               <CancelBill
                    sessionId={bill.sessionId}
                    name={name}
                    started={bill.orders.some((o) => isStarted(o.status, bill.takeaway))}
                    staffMode={ctx.staffMode}
               />
          ) : null
     // Nothing new on the ticket: what can be done with the bill now
     const ticketIdle = bill ? (
          <TicketTotals bill={bill} rate={rate} copy={m.desk}>
               {bill.state === 'ok' ? (
                    <>
                         {/* No table, not paid yet: the kitchen gets it once it is paid */}
                         {bill.takeaway && !bill.prepaid && usesKitchen(ctx.outlet) && (
                              <Note>{copy.holdNote}</Note>
                         )}
                         <Link
                              href={posHref({ visit: bill.sessionId, pay: true })}
                              scroll={false}
                              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 text-[0.9375rem] font-semibold text-white hover:bg-brand-800"
                         >
                              <Banknote aria-hidden className="size-4" />
                              {interpolate(copy.charge, {
                                   amount: formatMoney(bill.totals.total, 'USD', { cents: true }),
                              })}
                         </Link>
                         {cancelBill}
                    </>
               ) : (
                    <>
                         <Note>
                              {bill.prepaid
                                   ? copy.prepaidNote
                                   : bill.state === 'inProgress'
                                     ? m.desk.notReady
                                     : m.desk.nothing}
                         </Note>
                         {cancelBill}
                         {/* Nothing left to pay (all cancelled / voided / paid): Close unlocks */}
                         {bill.state === 'empty' && (
                              <CloseVisitButton sessionId={bill.sessionId} name={name} />
                         )}
                    </>
               )}
          </TicketTotals>
     ) : undefined
     // The same ticket, for the drawer panel's open / close addresses
     const here = bill ? { visit: bill.sessionId } : freeTable ? { table: freeTable.tableId } : {}
     const dc = m.drawer
     const drawerPanel = drawer ? (
          <>
               <p className="text-sm text-ink-2">
                    {interpolate(dc.openSince, {
                         time: formatTime(
                              clockAtRestaurant(new Date(drawer.openedAt)).time,
                              locale,
                         ),
                         name: drawer.openedBy,
                    })}
               </p>
               <div className="flex flex-wrap gap-2">
                    <MovementButton />
                    <CloseDrawerButton
                         drawerId={drawer.id}
                         expected={{ usd: drawer.totals.expected, khr: drawer.totals.khr.expected }}
                    />
               </div>
               <DrawerLedger
                    currency="USD"
                    totals={drawer.totals}
                    sub={plural(locale, drawer.sales, dc.salesCount)}
                    copy={dc}
               />
               <DrawerLedger currency="KHR" totals={drawer.totals.khr} copy={dc} />
               <Link
                    href={APP_ROUTES.cashDrawer}
                    className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline"
               >
                    {dc.seeAll}
                    <ChevronRight aria-hidden className="size-4" />
               </Link>
          </>
     ) : (
          <>
               <Note>{dc.closedBody}</Note>
               <OpenDrawerButton />
          </>
     )

     // Once sent: its bill — with no table, straight to Take payment (paid first)
     const doneHref = `${APP_ROUTES.pos}?visit={visit}${newSale ? '&pay=1' : ''}`

     return (
          <TranslationsProvider namespaces={['billing', 'ordering']}>
               <LiveRefresh />
               <PosFrame
                    tabs={<BillingTabs active="pos" />}
                    summary={<TablesSummary tables={tables} locale={locale} copy={copy} />}
                    panel={
                         <>
                              <DrawerBar
                                   drawer={drawer}
                                   locale={locale}
                                   copy={m.desk}
                                   href={posHref({ ...here, panel: 'drawer' })}
                              />
                              <TablesStrip
                                   tables={tables}
                                   free={free}
                                   current={
                                        bill
                                             ? { visit: bill.sessionId }
                                             : freeTable
                                               ? { table: freeTable.tableId }
                                               : 'new'
                                   }
                                   copy={copy}
                                   desk={m.desk}
                                   locale={locale}
                              />
                         </>
                    }
               >
                    {pad ? (
                         <OrderPad
                              key={bill?.sessionId ?? `t${tableId ?? 'new'}`}
                              pad={pad}
                              cartKey={tableId !== null ? `table-${tableId}` : 'new'}
                              sentTo={tableId !== null ? name : ordering.staff.takeaway}
                              ticketLabel={name}
                              ticketTop={ticketTop}
                              ticketIdle={ticketIdle}
                              charge={newSale}
                              // A sale with no table is one order (it is paid on its own)
                              locked={bill?.takeaway ? copy.locked : undefined}
                              doneHref={doneHref}
                         />
                    ) : (
                         <section
                              aria-labelledby="pos-ticket"
                              className="max-w-md space-y-4 rounded-3xl border border-line bg-white p-4"
                         >
                              {ticketTop}
                              {ticketIdle ?? <p className="text-sm text-ink-2">{copy.pickTable}</p>}
                         </section>
                    )}
               </PosFrame>
               {bill?.state === 'ok' && (
                    <PaySheet
                         open={params.pay === '1'}
                         title={interpolate(copy.payTitle, { name })}
                         sessionId={bill.sessionId}
                         total={bill.totals.total}
                         rate={rate}
                         drawerOpen={drawer !== null}
                         rielInDrawer={drawer?.totals.khr.expected ?? 0}
                         note={bill.takeaway ? copy.payFirst : undefined}
                    />
               )}
               {paid && (
                    <PaidSheet
                         invoice={paid.number}
                         total={paid.total}
                         method={paid.payment?.method ?? null}
                         change={{
                              usd: paid.payment?.change ?? 0,
                              khr: paid.payment?.changeKhr ?? 0,
                         }}
                    />
               )}
               {/* One sheet each, so a closing one keeps its content while it slides out */}
               <PosSheet open={panel === 'drawer'} title={dc.metaTitle} closeHref={posHref(here)}>
                    {drawerPanel}
               </PosSheet>
               {(['dining', 'takeaway', 'earlier'] as const).map((kind) => (
                    <PosSheet
                         key={kind}
                         open={panel === kind}
                         title={
                              kind === 'dining'
                                   ? m.desk.dining
                                   : kind === 'takeaway'
                                     ? copy.takeaway
                                     : // "Earlier days · 2 Dec – 3 Dec"
                                       [copy.earlier, earlierDays(tables, locale)]
                                            .filter(Boolean)
                                            .join(' · ')
                         }
                         closeHref={posHref(here)}
                    >
                         <VisitList
                              kind={kind}
                              tables={tables}
                              free={free}
                              held={held}
                              current={bill?.sessionId ?? null}
                              locale={locale}
                              copy={copy}
                              desk={m.desk}
                         />
                    </PosSheet>
               ))}
          </TranslationsProvider>
     )
}
