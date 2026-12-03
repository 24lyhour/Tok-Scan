import { UtensilsCrossed } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'

import { TranslationsProvider } from '@/i18n/provider'
import { getNamespace } from '@/i18n/messages'
import { getTranslations } from '@/i18n/server'
import { loadOrderPad, OrderPad } from '@/modules/ordering'
import { getOrgContext } from '@/modules/tenancy'
import { LiveRefresh } from '@/shared/components/live-refresh'
import { Note } from '@/shared/components/ui/note'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { interpolate } from '@/shared/i18n/format'

import { BillingTabs } from '../components/billing-tabs'
import { BillView } from '../desk/components/bill-view'
import { DrawerBar } from '../desk/components/drawer-bar'
import { PaymentPanel } from '../desk/components/payment-panel'
import { loadPos } from '../desk/data'
import { loadOpenDrawer } from '../drawer/data'
import { CloseVisitButton } from './components/close-visit-button'
import { NewOrderButton } from './components/new-order-button'
import { PosTables } from './components/pos-tables'
import { isPosFilter, posHref } from './href'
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
 * /pos — the Cashier POS (Module 7, guide p.14), three panes:
 *   1. Active tables (All / To pay / Dining), "+ New order" at a free table (walk-ins);
 *   2. the chosen table's bill — ITEM · ORDER · QTY · PRICE · AMOUNT, Void 🛡, % Discount, "Add
 *      items" (the staff order pad, sent to the kitchen like a guest's order);
 *   3. Take payment: Cash (keypad, quick amounts, change in USD + Riel) / KHQR / Card / Other —
 *      paying closes the table ("Close unlocks when balance = $0.00").
 * On top, the cash drawer. The owner, or staff who may take payments (Manager, Cashier); 🛡
 * actions ask a manager's PIN on a staff device. Updates every 10 s.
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
     const status = getNamespace(locale, 'ordering').staff.status
     const params = await searchParams
     const show = isPosFilter(params.show) ? params.show : 'all'
     const [{ tables, free, bill, freeTable, rate }, drawer] = await Promise.all([
          loadPos(
               ctx,
               {
                    visit: idParam(params.visit),
                    table: idParam(params.table),
                    // "New order": no table chosen, none highlighted
                    none: params.new === '1',
               },
               locale,
          ),
          loadOpenDrawer(ctx),
     ])
     // "New order" (the table optional), else the chosen table's order pad
     const newOrder = params.new === '1'
     const tableId = newOrder
          ? null
          : bill && !bill.takeaway
            ? bill.tableId
            : (freeTable?.tableId ?? null)
     const tableName = newOrder
          ? copy.newOrder
          : bill
            ? visitName(bill, m)
            : interpolate(m.desk.table, { label: freeTable?.label ?? '' })
     const pad =
          ctx.can.workOrders && (newOrder || (params.add === '1' && tableId !== null))
               ? await loadOrderPad(ctx, newOrder ? null : tableId)
               : null
     // "New order" chooses among the active tables: free ones, then those with guests
     const choose = newOrder
          ? [
                 ...free.map((t) => ({ id: t.tableId, label: t.label, busy: false })),
                 ...tables
                      .filter((t) => !t.takeaway)
                      .filter((t, i, all) => all.findIndex((o) => o.tableId === t.tableId) === i)
                      .map((t) => ({ id: t.tableId, label: t.label, busy: true })),
            ]
          : undefined
     const here = bill
          ? posHref({ visit: bill.sessionId, show })
          : posHref({ table: tableId ?? undefined, show })
     // A takeaway is one order: more dishes are a new takeaway
     const addHref = tableId !== null ? posHref({ table: tableId, add: true, show }) : null
     // Once sent: the order's bill (OrderPad puts its visit in)
     const doneHref = `${APP_ROUTES.pos}?visit={visit}${show === 'all' ? '' : `&show=${show}`}`

     return (
          <TranslationsProvider namespaces={['billing', 'ordering']}>
               <LiveRefresh />
               <div className="space-y-5">
                    <BillingTabs active="pos" />
                    <div className="flex flex-wrap items-center gap-3">
                         <p className="max-w-3xl min-w-0 text-sm text-ink-2">{copy.intro}</p>
                         <NewOrderButton
                              href={posHref({ newOrder: true, show })}
                              label={copy.newOrder}
                         />
                    </div>
                    <DrawerBar drawer={drawer} locale={locale} copy={m.desk} />

                    <div className="grid gap-5 lg:grid-cols-[17rem_minmax(0,1fr)] xl:grid-cols-[17rem_minmax(0,1fr)_21rem]">
                         <PosTables
                              tables={tables}
                              currentVisit={bill?.sessionId ?? null}
                              show={show}
                              locale={locale}
                              copy={copy}
                              desk={m.desk}
                         />
                         {pad ? (
                              <section
                                   aria-label={tableName}
                                   className="rounded-3xl border border-line bg-white p-5 xl:col-span-2"
                              >
                                   <OrderPad
                                        pad={pad}
                                        tableName={tableName}
                                        tables={choose}
                                        backHref={here}
                                        doneHref={doneHref}
                                   />
                              </section>
                         ) : (
                              <>
                                   <section
                                        aria-labelledby="pay-bill"
                                        className="rounded-3xl border border-line bg-white p-5"
                                   >
                                        {bill ? (
                                             <BillView
                                                  bill={bill}
                                                  rate={rate}
                                                  staffMode={ctx.staffMode}
                                                  locale={locale}
                                                  name={tableName}
                                                  addHref={addHref}
                                                  copy={m.desk}
                                                  posCopy={copy}
                                                  statusName={(s) => status[s]}
                                             />
                                        ) : freeTable ? (
                                             <div className="space-y-3">
                                                  <h2
                                                       id="pay-bill"
                                                       className="text-lg font-bold text-ink"
                                                  >
                                                       {interpolate(copy.freeTitle, {
                                                            table: tableName,
                                                       })}
                                                  </h2>
                                                  <p className="max-w-md text-sm text-ink-2">
                                                       {copy.freeBody}
                                                  </p>
                                                  <Link
                                                       href={addHref ?? here}
                                                       className="inline-flex h-11 items-center gap-2 rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800"
                                                  >
                                                       <UtensilsCrossed
                                                            aria-hidden
                                                            className="size-4"
                                                       />
                                                       {copy.startOrder}
                                                  </Link>
                                             </div>
                                        ) : (
                                             <>
                                                  <h2 id="pay-bill" className="sr-only">
                                                       {copy.metaTitle}
                                                  </h2>
                                                  <p className="text-sm text-ink-2">{copy.pick}</p>
                                             </>
                                        )}
                                   </section>
                                   {bill && (
                                        <div className="self-start lg:col-start-2 xl:col-start-3">
                                             {bill.state === 'ok' ? (
                                                  <div className="space-y-3">
                                                       {/* No table: the customer pays first */}
                                                       {bill.takeaway && (
                                                            <Note>{copy.payFirst}</Note>
                                                       )}
                                                       <PaymentPanel
                                                            key={`${bill.sessionId}-${bill.totals.total}`}
                                                            sessionId={bill.sessionId}
                                                            total={bill.totals.total}
                                                            rate={rate}
                                                            drawerOpen={drawer !== null}
                                                       />
                                                  </div>
                                             ) : (
                                                  <div className="space-y-3">
                                                       <Note>
                                                            {bill.prepaid
                                                                 ? copy.prepaidNote
                                                                 : bill.state === 'inProgress'
                                                                   ? m.desk.notReady
                                                                   : m.desk.nothing}
                                                       </Note>
                                                       {/* Nothing left to pay (all cancelled /
                                                           voided / paid): Close unlocks */}
                                                       {bill.state === 'empty' && (
                                                            <CloseVisitButton
                                                                 sessionId={bill.sessionId}
                                                                 name={tableName}
                                                            />
                                                       )}
                                                  </div>
                                             )}
                                        </div>
                                   )}
                              </>
                         )}
                    </div>
               </div>
          </TranslationsProvider>
     )
}
