import { Banknote, ChevronRight, Plus } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'

import { TranslationsProvider } from '@/i18n/provider'
import { getNamespace } from '@/i18n/messages'
import { getTranslations } from '@/i18n/server'
import { KitchenAutoPrint, loadKitchenToPrint, loadOrderPad, OrderPad } from '@/modules/ordering'
import { autoPrintsKitchen, usesKitchen, usesPosTables } from '@/modules/ordering/rules'
import { abaFakeMode, abaIsOn, posAllows, posPaymentsOf } from '@/modules/payment-methods'
import { getOrgContext } from '@/modules/tenancy'
import { drawerCurrenciesOf, shownCurrencies } from '@/modules/tenancy/rules'
import { LiveRefresh } from '@/shared/components/live-refresh'
import { Note } from '@/shared/components/ui/note'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formatMoney, formatTime, interpolate, plural } from '@/shared/i18n/format'
import type { FeedLine, FeedTotals } from '@/shared/lib/customer-feed'
import { clockAtRestaurant } from '@/shared/lib/time'

import { COUNTER_METHODS } from '../collections/payments/constants'
import { BillingTabs } from '../components/billing-tabs'
import { DrawerBar } from '../desk/components/drawer-bar'
import { loadPos, loadPosOrders } from '../desk/data'
import { CloseDrawerButton } from '../drawer/components/close-drawer-button'
import { DrawerLedger } from '../drawer/components/drawer-ledger'
import { MovementButton } from '../drawer/components/movement-button'
import { PRIMARY } from '../drawer/components/drawer-ui'
import { OpenDrawerButton } from '../drawer/components/open-drawer-button'
import { loadCarryOver, loadOpenDrawer } from '../drawer/data'
import { OfflineKeeper } from '../offline/components/offline-keeper'
import { loadOfflineSnapshot } from '../offline/data'
import { loadReceipt } from '../receipt/data'
import type { BillLine, BillTotals } from '../logic/bill'
import { isStarted } from '../logic/edit-bill'
import { autoPrintsReceipt, autoSendsOffline } from '../logic/pos-settings'
import { CloseVisitButton } from './components/close-visit-button'
import { PosDisplayFeed } from './components/display-feed'
import { CancelBill } from './components/edit-bill'
import { MoveTable } from './components/move-table'
import { OpenDrawerPrompt } from './components/open-drawer-prompt'
import { OrdersPanel } from './components/orders-panel'
import { PosSheet } from './components/pos-sheet'
import { PaidSheet } from './components/paid-sheet'
import { PaySheet } from './components/pay-sheet'
import { PosFrame } from './components/pos-frame'
import { earlierDays, TablesStrip, TablesSummary, VisitList } from './components/tables-strip'
import { SaleTypeTabs } from './components/sale-type-tabs'
import { TicketDiscount, TicketHeader, TicketSent, TicketTotals } from './components/ticket'
import { posHref, posPanelOf, SALE_TYPE_COOKIE, saleTypeOf } from './href'
import { visitName } from './name'

export async function posMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('billing')
     return { title: m.pos.metaTitle }
}

/** The customer display's copy of the ticket: only what it shows */
const feedLines = (lines: BillLine[]): FeedLine[] =>
     lines.map(({ name, options, quantity, amount }) => ({ name, options, quantity, amount }))
const feedTotals = (t: BillTotals | null | undefined): FeedTotals | null =>
     t
          ? {
                 subtotal: t.subtotal,
                 discount: t.discount,
                 serviceCharge: t.serviceCharge,
                 vat: t.vat,
                 total: t.total,
            }
          : null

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
 *     Card / Other (KHQR with ABA PayWay on: ABA's QR, here and on the customer display
 *     `/display`, confirmed by ABA); paid → "Paid" (`paid=INV-…`): the change, Print receipt (80 mm), Next sale;
 *   - Move table on a table's bill: to a free table, or onto guests (one bill);
 *   - New sale has two tabs (`eat=takeaway|dine_in`, decided 2026-12-04): how the guest eats, no
 *     table either way, paid first — Dining has the service charge, Takeaway doesn't;
 *   - Settings → Kitchen & service "Tables on the POS" off (guests sit where they like): no free
 *     tables; the Dining chip only while something is open under it; New sale starts on Dining;
 *   - Dining (tables, and Dining sales with no table) and Takeaway are one chip each in the strip:
 *     they open their list from the right (`panel=dining|takeaway`); visits left open from an earlier business day go under a red
 *     Earlier days chip (`panel=earlier`), never mixed with today's;
 *   - **Orders** (next to Hide tables) opens today's orders from the right (`panel=orders`): tabs,
 *     search, each order's dishes, **Open bill** (not paid yet) and **Receipt** (paid);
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
     // Guests sit where they like (tables off): no table to pick, New sale starts on Dining
     const tablesOn = usesPosTables(ctx.outlet)
     // The tab picked, else this device's last one, else by the setting
     const eat =
          saleTypeOf(params.eat) ??
          saleTypeOf((await cookies()).get(SALE_TYPE_COOKIE)?.value) ??
          (tablesOn ? 'takeaway' : 'dine_in')
     const kitchenPrints = autoPrintsKitchen(ctx.outlet)
     const [pos, drawer, carry, paid, orderRows, abaOn, kitchenTickets] = await Promise.all([
          loadPos(ctx, { visit, table }, locale),
          loadOpenDrawer(ctx),
          // The cash the last shift left: "Open drawer" starts from it
          loadCarryOver(ctx),
          // Just paid: "Paid" with the change and Print receipt
          paidNumber ? loadReceipt(ctx, paidNumber, locale) : null,
          // Today's orders: only while their panel is open
          panel === 'orders' ? loadPosOrders(ctx, locale) : null,
          // ABA PayWay on: KHQR shows ABA's QR, confirmed by ABA (ABA's POS flow)
          params.pay === '1' ? abaIsOn(ctx.payload, ctx.organization.id) : false,
          // Settings → Printer → kitchen tickets: the orders that get one (the POS prints new ones)
          kitchenPrints ? loadKitchenToPrint(ctx) : [],
     ])
     const { tables, held, bill, freeTable, rate } = pos
     const free = tablesOn ? pos.free : []
     // The ticket: a bill, a free table, or a new sale with no table
     const tableId = bill ? (bill.takeaway ? null : bill.tableId) : (freeTable?.tableId ?? null)
     const newSale = !bill && !freeTable
     const pad = ctx.can.workOrders ? await loadOrderPad(ctx, tableId, eat) : null
     // Saved on this device for selling with no internet: menu, drawer, tables and their bills
     const offline = await loadOfflineSnapshot(ctx, {
          pad,
          rate,
          drawer: drawer ? { usd: drawer.totals.expected, khr: drawer.totals.khr.expected } : null,
          carry,
          locale,
          seated: tables,
          free,
     })
     const name = bill
          ? visitName(bill, m)
          : freeTable
            ? interpolate(m.desk.table, { label: freeTable.label })
            : copy.newSale
     const since = (iso: string) =>
          interpolate(copy.since, {
               time: formatTime(clockAtRestaurant(new Date(iso)).time, locale),
          })

     // An ABA payment still open (the guest's phone, or the counter's QR): the bill is locked, as
     // the server refuses any change meanwhile. The guest's: "The guest is paying $5.78… until 11:19"
     const pending = bill?.onlinePending ?? null
     const guestPaying =
          pending?.source === 'guest'
               ? interpolate(copy.guestPaying, {
                      amount: formatMoney(pending.amount, 'USD', { cents: true }),
                      time: formatTime(clockAtRestaurant(new Date(pending.expiresAt)).time, locale),
                 })
               : null
     const header = bill ? (
          <TicketHeader
               tag={bill.takeaway ? (bill.eatIn ? copy.diningTag : copy.takeawayTag) : bill.label}
               name={name}
               sub={since(bill.startedAt)}
               requested={bill.requested}
               requestedLabel={
                    bill.requestedWith ? m.desk.requestedWith[bill.requestedWith] : m.desk.requested
               }
               discount={
                    bill.state !== 'empty' && !bill.prepaid && !pending ? (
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
          <>
               <TicketHeader
                    tag={<Plus aria-hidden className="size-5" />}
                    name={name}
                    sub={eat === 'dine_in' ? copy.newSaleDiningHint : copy.newSaleHint}
               />
               {pad && <SaleTypeTabs current={eat} copy={copy.saleType} />}
          </>
     )
     // A bill not paid yet (table or takeaway): − qty + on what was sent, or Cancel it all
     const editable = Boolean(bill && !bill.prepaid && bill.orders.length > 0 && !pending)
     // What was sent already: under the ticket's header, scrolling with the new items
     const ticketTop = bill ? (
          <TicketSent
               bill={bill}
               staffMode={ctx.staffMode}
               copy={m.desk}
               statusName={(s) => ordering.staff.status[s]}
               editable={editable}
               locked={Boolean(pending)}
          />
     ) : undefined
     // A bill not paid yet (table or takeaway): Cancel it all
     const cancelBill =
          bill && editable ? (
               <CancelBill
                    sessionId={bill.sessionId}
                    name={name}
                    started={bill.orders.some((o) => isStarted(o.status, bill.payFirst))}
                    staffMode={ctx.staffMode}
               />
          ) : null
     // Nothing new on the ticket: what can be done with the bill now
     const ticketIdle = bill ? (
          <TicketTotals bill={bill} rate={rate} copy={m.desk}>
               {bill.state === 'ok' ? (
                    <>
                         {/* The guest is paying on their phone: wait (no Charge, no Cancel), or
                             it would be paid twice */}
                         {guestPaying && (
                              <Note className="border-saffron-500 bg-saffron-50 text-ink">
                                   {guestPaying}
                              </Note>
                         )}
                         {/* Paid first, not paid yet: the kitchen gets it once it is paid */}
                         {bill.payFirst && !bill.prepaid && usesKitchen(ctx.outlet) && (
                              <Note>{copy.holdNote}</Note>
                         )}
                         {/* The counter's own QR waiting: Charge opens it again */}
                         {!guestPaying && (
                              <Link
                                   href={posHref({ visit: bill.sessionId, pay: true })}
                                   scroll={false}
                                   className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 text-[0.9375rem] font-semibold text-white hover:bg-brand-800"
                              >
                                   <Banknote aria-hidden className="size-4" />
                                   {interpolate(copy.charge, {
                                        amount: formatMoney(bill.totals.total, 'USD', {
                                             cents: true,
                                        }),
                                   })}
                              </Link>
                         )}
                         {cancelBill}
                    </>
               ) : (
                    <>
                         <Note>
                              {bill.prepaid
                                   ? bill.takeaway
                                        ? copy.prepaidNote
                                        : copy.prepaidTableNote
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
     const here = bill
          ? { visit: bill.sessionId }
          : freeTable
            ? { table: freeTable.tableId }
            : { eat }
     const dc = m.drawer
     // The branch's drawer currencies; the open drawer shows one switched off that it still holds
     const drawerOn = drawerCurrenciesOf(ctx.outlet)
     const drawerShown = drawer
          ? shownCurrencies(drawerOn, {
                 usd: drawer.totals.expected,
                 khr: drawer.totals.khr.expected,
            })
          : drawerOn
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
                    <MovementButton currencies={drawerShown} />
                    <CloseDrawerButton
                         drawerId={drawer.id}
                         expected={{ usd: drawer.totals.expected, khr: drawer.totals.khr.expected }}
                         float={{ usd: drawer.totals.float, khr: drawer.totals.khr.float }}
                         currencies={drawerOn}
                    />
               </div>
               {drawerShown.usd && (
                    <DrawerLedger
                         currency="USD"
                         totals={drawer.totals}
                         sub={plural(locale, drawer.sales, dc.salesCount)}
                         copy={dc}
                    />
               )}
               {drawerShown.khr && (
                    <DrawerLedger
                         currency="KHR"
                         totals={drawer.totals.khr}
                         sub={
                              drawerShown.usd
                                   ? undefined
                                   : plural(locale, drawer.sales, dc.salesCount)
                         }
                         copy={dc}
                    />
               )}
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
               <OpenDrawerButton carry={carry} currencies={drawerOn} />
          </>
     )

     // Once sent: its bill — with no table, straight to Take payment (paid first)
     const doneHref = `${APP_ROUTES.pos}?visit={visit}${newSale ? '&pay=1' : ''}`

     return (
          <TranslationsProvider namespaces={['billing', 'ordering']}>
               <LiveRefresh />
               {/* Settings → Printer: the kitchen's paper ticket of each new order — sent here, or
                   a guest's QR order — on a device that prints (one tablet at the counter) */}
               <KitchenAutoPrint tickets={kitchenTickets} on={kitchenPrints} />
               {/* The drawer is closed: open it first (cash goes into it); Not now = card and QR */}
               {posAllows(posPaymentsOf(ctx.organization), 'cash') && (
                    <OpenDrawerPrompt
                         closed={!drawer}
                         blocked={Boolean(panel) || params.pay === '1' || Boolean(paidNumber)}
                         openButton={
                              <OpenDrawerButton
                                   carry={carry}
                                   currencies={drawerOn}
                                   triggerClassName={`${PRIMARY} w-full`}
                              />
                         }
                    />
               )}
               {/* The customer display (same computer): this ticket, then "Thank you" once paid */}
               <PosDisplayFeed
                    ticket={{
                         outlet: ctx.outlet.id,
                         title: name,
                         rate,
                         lines: feedLines(paid?.lines ?? bill?.lines ?? []),
                         totals: feedTotals(
                              paid ?? (bill?.state !== 'empty' ? bill?.totals : null),
                         ),
                         paid: paid ? { total: paid.total } : null,
                    }}
               />
               <PosFrame
                    // In the frame's own sticky row (no border or stickiness of their own)
                    tabs={<BillingTabs active="pos" className="static border-b-0" />}
                    // Ready to sell with no internet; sends what was sold offline
                    notice={
                         <OfflineKeeper
                              snapshot={offline}
                              autoSync={autoSendsOffline(ctx.outlet)}
                         />
                    }
                    summary={
                         <TablesSummary
                              tables={tables}
                              locale={locale}
                              copy={copy}
                              tablesOn={tablesOn}
                         />
                    }
                    ordersHref={posHref({ ...here, panel: 'orders' })}
                    tablesOn={tablesOn}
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
                                   tablesOn={tablesOn}
                              />
                         </>
                    }
               >
                    {pad ? (
                         <OrderPad
                              key={bill?.sessionId ?? `t${tableId ?? 'new'}`}
                              pad={pad}
                              cartKey={tableId !== null ? `table-${tableId}` : 'new'}
                              sentTo={
                                   tableId !== null
                                        ? name
                                        : eat === 'dine_in'
                                          ? ordering.staff.dining
                                          : ordering.staff.takeaway
                              }
                              ticketLabel={name}
                              ticketHead={header}
                              ticketTop={ticketTop}
                              ticketIdle={ticketIdle}
                              charge={newSale}
                              orderType={eat}
                              askGuestTag={newSale}
                              // A sale with no table is one order (it is paid on its own)
                              locked={bill?.takeaway ? copy.locked : undefined}
                              doneHref={doneHref}
                         />
                    ) : (
                         <section
                              aria-labelledby="pos-ticket"
                              className="max-w-md space-y-4 rounded-3xl border border-line bg-white p-4"
                         >
                              {header}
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
                         note={guestPaying ?? (bill.takeaway ? copy.payFirst : undefined)}
                         abaQr={
                              abaOn ? { payee: ctx.organization.name, fake: abaFakeMode() } : null
                         }
                         methods={COUNTER_METHODS.filter((x) =>
                              posAllows(posPaymentsOf(ctx.organization), x),
                         )}
                         // Cash with the drawer closed: open it right here, then pay
                         openDrawer={
                              drawer ? undefined : (
                                   <OpenDrawerButton
                                        carry={carry}
                                        currencies={drawerOn}
                                        triggerClassName={`${PRIMARY} w-full`}
                                   />
                              )
                         }
                    />
               )}
               {paid && (
                    <PaidSheet
                         invoice={paid.number}
                         autoPrint={autoPrintsReceipt(ctx.outlet)}
                         total={paid.total}
                         methods={paid.payments.map((x) => x.method)}
                         change={{
                              usd: paid.payments.find((x) => x.method === 'cash')?.change ?? 0,
                              khr: paid.payments.find((x) => x.method === 'cash')?.changeKhr ?? 0,
                         }}
                    />
               )}
               {/* One sheet each, so a closing one keeps its content while it slides out */}
               <PosSheet
                    open={panel === 'orders'}
                    title={copy.orders.title}
                    closeHref={posHref(here)}
               >
                    {orderRows && <OrdersPanel rows={orderRows} />}
               </PosSheet>
               <PosSheet open={panel === 'drawer'} title={dc.metaTitle} closeHref={posHref(here)}>
                    {drawerPanel}
               </PosSheet>
               {(['dining', 'takeaway', 'earlier'] as const).map((kind) => (
                    <PosSheet
                         key={kind}
                         open={panel === kind}
                         title={
                              kind === 'dining'
                                   ? copy.saleType.dining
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
