'use client'

import {
     ArrowRight,
     ChefHat,
     CircleCheck,
     Clock,
     CloudOff,
     ListOrdered,
     Printer,
     ShoppingBag,
     Wallet,
     Wifi,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'

import { I18nProvider, useTranslations } from '@/i18n/client'
import type { Messages } from '@/i18n/messages'
import { OrderPad, type PadTicket } from '@/modules/ordering/client'
import { ModalBody, TokScanModal } from '@/shared/components/tok-scan-modal'
import { toast } from '@/shared/components/toast'
import { Note } from '@/shared/components/ui/note'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formatDay, formatMoney, formatTime, interpolate, plural } from '@/shared/i18n/format'
import { defaultLocale, type Locale, LOCALE_COOKIE, localeCodes } from '@/shared/i18n/locales'
import { devicePrints } from '@/shared/lib/print/device-printer'
import { clockAtRestaurant } from '@/shared/lib/time'
import { cn } from '@/shared/lib/utils'

import { PaymentPanel } from '../../desk/components/payment-panel'
import { cashPair } from '../../drawer/components/drawer-ui'
import { type BillLine, cashChange, splitChange } from '../../logic/bill'
import {
     nextKitchen,
     OFFLINE_QUEUE_MAX,
     type OfflineCashMove,
     type OfflineDiscount,
     type OfflineKitchen,
     type OfflineSale,
     type OfflineShiftEvent,
     type OfflineSnapshot,
     type OfflineTab,
     offlineLines,
     offlineShiftNow,
     offlineTables,
     offlineTotals,
     saleBillTotals,
     servedKitchen,
     snapshotProblem,
     tabBill,
} from '../../logic/offline-sale'
import { PrinterButton } from '../../pos/components/printer-button'
import type { PayResult } from '../../server/pay'
import type { TakePaymentInput } from '../../validation/billing.schema'
import {
     addMove,
     addSale,
     addShiftEvent,
     nextReceiptNumber,
     readSales,
     readSnapshot,
     saveTab,
     updateRoundKitchen,
     updateSaleKitchen,
     useOfflineQueue,
     waitingCount,
} from '../store'
import { type KitchenCard, OfflineKitchenBoard } from './offline-kitchen'
import { OfflineOrders } from './offline-orders'
import { OfflinePrint, type PrintJob } from './offline-print'
import { OfflineDiscountBox } from './offline-discount'
import { OfflineDrawer } from './offline-drawer'
import { OfflineMyShift } from './offline-shift'
import {
     type OfflineTableEntry,
     OfflineTableStrip,
     TableTicketIdle,
     TableTicketTop,
} from './offline-tables'
import { removedJob, roundJob, saleJob, tabReceiptJob } from './print-jobs'
import { SyncAlert, SyncAsk } from './sync-alert'
import { useOfflineSync } from './use-offline-sync'

type RegisterMessages = Pick<Messages, 'common' | 'billing' | 'ordering' | 'staff'>

/** The register's tabs: sell, what was done offline, the kitchen, My shift */
type View = 'sell' | 'orders' | 'kitchen' | 'drawer' | 'shift'

function subscribeOnline(onChange: () => void) {
     window.addEventListener('online', onChange)
     window.addEventListener('offline', onChange)
     return () => {
          window.removeEventListener('online', onChange)
          window.removeEventListener('offline', onChange)
     }
}

/** The language picked on this device (the app's cookie), else the one the POS last used */
function deviceLocale(snapshot: OfflineSnapshot | null): Locale {
     const saved = document.cookie.match(new RegExp(`(?:^|; )${LOCALE_COOKIE}=([^;]*)`))?.[1]
     const fromCookie = localeCodes.find((code) => code === saved)
     return fromCookie ?? snapshot?.locale ?? defaultLocale
}

/**
 * /pos-offline — the POS with no internet (decided 2026-12-16): new sales and tables, paid in
 * cash. The service worker opens it when the POS can't load; it works from what the POS saved on
 * this device (menu, taxes, Riel rate, drawer, tables and their bills) — nothing comes from the
 * server. A new sale prints its kitchen ticket (branches with the Kitchen Display) and receipt; at
 * a table each "Send to kitchen" prints its kitchen ticket, and Charge its receipt. All waits on
 * the device; the POS sends it once the internet is back. Every language ships with the page.
 */
export function OfflineRegister({ messages }: { messages: Record<Locale, RegisterMessages> }) {
     // Device storage exists only in the browser, and IndexedDB answers later: nothing till then
     const [state, setState] = useState<{ snapshot: OfflineSnapshot | null; locale: Locale }>()
     useEffect(() => {
          // Opened for /pos with no internet: its own address, so sending what waits (whose answer
          // refreshes the page) never swaps the online POS in under it. A moment later: Next's
          // router listens to the address only once its own effects ran (after this child's);
          // changed before that, the router still thinks it is /pos and refreshes into the POS
          const move = window.setTimeout(() => {
               if (window.location.pathname !== APP_ROUTES.posOffline) {
                    window.history.replaceState(null, '', APP_ROUTES.posOffline)
               }
          }, 0)
          let live = true
          void readSnapshot().then((snapshot) => {
               if (live) setState({ snapshot, locale: deviceLocale(snapshot) })
          })
          return () => {
               live = false
               window.clearTimeout(move)
          }
     }, [])
     const locale = state?.locale ?? defaultLocale
     return (
          <I18nProvider locale={locale} messages={messages[locale]}>
               {state ? <Register snapshot={state.snapshot} /> : null}
          </I18nProvider>
     )
}

/** Being charged: a new sale (the order pad waits on it), or a table's bill */
type Charging =
     | { kind: 'sale'; title: string; ticket: PadTicket; sale: Draft }
     | { kind: 'tab'; title: string; tab: OfflineTab; lines: BillLine[]; total: number }

/** Just paid: what the Paid window shows */
type Paid = {
     receipt: string
     total: number
     change: { usd: number; khr: number }
     /** The guest's receipt on paper: printed already (Settings → Printer → auto print), or on a tap */
     print: PrintJob | null
     printed: boolean
}

function Register({ snapshot }: { snapshot: OfflineSnapshot | null }) {
     const { m, locale } = useTranslations('billing')
     const copy = m.offline
     const online = useSyncExternalStore(
          subscribeOnline,
          () => navigator.onLine,
          () => false,
     )
     const queue = useOfflineQueue()
     // Checked when the page opens (a menu saved 7 days ago is too old)
     const [problem] = useState(() => snapshotProblem(snapshot, Date.now()))
     const [type, setType] = useState<OfflineSale['type']>(
          snapshot && !snapshot.tablesOn ? 'dine_in' : 'takeaway',
     )
     // The ticket: the new sale, or a table (its id)
     const [current, setCurrent] = useState<number | 'new'>('new')
     const [charging, setCharging] = useState<Charging | null>(null)
     // The order pad waits on a new sale's payment (true = paid)
     const settle = useRef<((paid: boolean) => void) | null>(null)
     const [paid, setPaid] = useState<Paid | null>(null)
     // What the printer gets next (printed as soon as it shows)
     // One after the other (two tapped quickly both print): the one on the page, then those waiting
     const [printing, setPrinting] = useState<PrintJob[]>([])
     const [printed, setPrinted] = useState<PrintJob | null>(null)
     const next = printing[0] ?? null
     const job = next ?? printed
     const setJob = useCallback((next: PrintJob | null) => {
          if (next) setPrinting((waiting) => [...waiting, next])
     }, [])
     const [view, setView] = useState<View>('sell')
     const { m: staffMessages } = useTranslations('staff')
     // A % discount given while charging (null: none / the visit's own)
     const [discount, setDiscount] = useState<OfflineDiscount | null>(null)
     // Back online: sent from here too, by itself (a popup while sending)
     // Settings → Offline: by themselves, or ask (not known until the snapshot is read)
     const sync = useOfflineSync({ auto: snapshot ? snapshot.autoSync !== false : null })
     // The kitchen's paper ticket: the Kitchen Display can't get the order now, or the branch prints
     // kitchen tickets anyway (Settings → Printer); sent once back, it isn't printed again
     const kitchenPaper = Boolean(snapshot && (snapshot.kitchen || snapshot.kitchenPaper === true))

     // My shift and the drawer now: the snapshot, then this device's offline taps and sales
     const now = useMemo(
          () =>
               snapshot
                    ? offlineShiftNow(snapshot, {
                           events: queue.shift,
                           sales: queue.sales,
                           tabs: queue.tabs,
                           moves: queue.moves,
                      })
                    : null,
          [snapshot, queue],
     )
     const drawer = now?.drawer ?? null
     // The last shift's cash can still be gone on from: no drawer open, nor opened from it offline
     const carry =
          snapshot?.shift?.carry && !snapshot.drawer
               ? queue.shift.some(
                      (e) => e.step.kind === 'clockIn' && e.step.drawer?.start === 'carry',
                 )
                    ? null
                    : snapshot.shift.carry
               : null
     // A new sale or round starts in the kitchen (branches with the Kitchen Display)
     const kitchenStart = (): OfflineKitchen | undefined =>
          snapshot?.kitchen ? { status: 'pending' } : undefined

     const typeName = type === 'dine_in' ? m.pos.saleType.dining : m.pos.saleType.takeaway
     const tableName = (label: string) => interpolate(m.desk.table, { label })

     // Each table with what is on it now, and its bill
     const entries = useMemo<(OfflineTableEntry & { bill: ReturnType<typeof tabBill> | null })[]>(
          () =>
               snapshot
                    ? offlineTables(snapshot.tables, queue.tabs).map((e) => {
                           const bill =
                                e.tab || e.online
                                     ? tabBill(
                                            {
                                                 online: e.online,
                                                 rounds: e.tab?.rounds ?? [],
                                                 taxes: e.tab?.taxes ?? snapshot.taxes.dine_in,
                                            },
                                            locale,
                                       )
                                     : null
                           return { ...e, bill, total: bill?.totals.total ?? null }
                      })
                    : [],
          [snapshot, queue.tabs, locale],
     )
     const entry = current === 'new' ? null : (entries.find((e) => e.table.id === current) ?? null)

     /** The table's tab as it is, or a new one (the guests sat down, or the internet just went) */
     const tabOf = (e: OfflineTableEntry, saved: OfflineSnapshot): OfflineTab =>
          e.tab ?? {
               id: crypto.randomUUID(),
               organizationId: saved.organization.id,
               outletId: saved.outlet.id,
               table: { id: e.table.id, label: e.table.label },
               online: e.online,
               startedAt: new Date().toISOString(),
               taxes: saved.taxes.dine_in,
               rounds: [],
               paid: null,
          }

     const onSend = useCallback(
          async (ticket: PadTicket) => {
               if (!snapshot) return false
               const waitingNow = await readSales().catch(() => [])
               if (waitingNow.length >= OFFLINE_QUEUE_MAX) {
                    toast.error(copy.full)
                    return false
               }
               const lines = offlineLines(ticket.lines, snapshot.categories)
               if (!lines.length) return false
               const taxes = snapshot.taxes[type]
               return new Promise<boolean>((resolve) => {
                    settle.current = resolve
                    setDiscount(null)
                    setCharging({
                         kind: 'sale',
                         title: interpolate(copy.payTitle, { name: typeName }),
                         ticket,
                         sale: { lines, taxes, totals: offlineTotals(lines, taxes) },
                    })
               })
          },
          [copy.full, copy.payTitle, snapshot, type, typeName],
     )

     // "Send to kitchen" at a table: a round kept on this device, its kitchen ticket printed
     const sendRound = async (e: OfflineTableEntry, ticket: PadTicket) => {
          if (!snapshot) return false
          const lines = offlineLines(ticket.lines, snapshot.categories)
          if (!lines.length) return false
          const at = new Date().toISOString()
          const round = {
               id: crypto.randomUUID(),
               at,
               lines,
               note: ticket.note,
               by: snapshot.cashier,
               kitchen: kitchenStart(),
          }
          const tab = tabOf(e, snapshot)
          if (!(await saveTab({ ...tab, rounds: [...tab.rounds, round] }))) {
               toast.error(copy.full)
               return false
          }
          const name = tableName(e.table.label)
          // This device prints ("Print on this device"); else Orders → Kitchen ticket
          if (kitchenPaper && devicePrints())
               setJob(roundJob(tab, round, tab.rounds.length, m, locale))
          toast.success(
               interpolate(kitchenPaper ? copy.roundPrinted : copy.roundSaved, { table: name }),
          )
          return true
     }

     const chargeTable = (e: OfflineTableEntry & { bill: ReturnType<typeof tabBill> | null }) => {
          if (!e.bill || !snapshot) return
          setDiscount(null)
          setCharging({
               kind: 'tab',
               title: interpolate(copy.payTitle, { name: tableName(e.table.label) }),
               tab: tabOf(e, snapshot),
               lines: e.bill.lines,
               total: e.bill.totals.total,
          })
     }

     const close = (done: boolean) => {
          settle.current?.(done)
          settle.current = null
          setCharging(null)
     }

     // What is being charged, with the discount given here
     const chargeTotal = !charging
          ? 0
          : charging.kind === 'sale'
            ? saleBillTotals({ totals: charging.sale.totals, discount: discount ?? undefined })
                   .total
            : tabBill({ ...charging.tab, discount: discount ?? charging.tab.discount }, locale)
                   .totals.total

     // "Confirm cash": the change, then it is kept on this device (nothing goes online)
     const submit = async (input: TakePaymentInput): Promise<PayResult> => {
          if (!snapshot || !charging || input.method !== 'cash')
               return { ok: false, error: 'generic' }
          const total = chargeTotal
          const received = { usd: input.received, khr: input.receivedKhr ?? 0 }
          const owed = cashChange(total, received, snapshot.rate)
          if (owed === null) return { ok: false, error: 'notEnough' }
          const changeIn = input.changeIn ?? 'usd'
          const change = splitChange(owed, snapshot.rate, changeIn)
          const cash = { received: received.usd, receivedKhr: received.khr, changeIn, change }
          const at = new Date().toISOString()
          const receipt = await nextReceiptNumber()
          // Settings → auto print (a snapshot saved before it: on, as then), on a device that prints
          const device = devicePrints()
          const autoPrint = snapshot.autoPrint !== false && device
          let receiptJob: PrintJob | null

          if (charging.kind === 'sale') {
               const { sale: draft, ticket } = charging
               const sale: OfflineSale = {
                    id: crypto.randomUUID(),
                    receipt,
                    organizationId: snapshot.organization.id,
                    outletId: snapshot.outlet.id,
                    at,
                    type,
                    guestTag: ticket.guestTag,
                    note: ticket.note,
                    lines: draft.lines,
                    taxes: draft.taxes,
                    totals: draft.totals,
                    rate: snapshot.rate,
                    by: snapshot.cashier,
                    cash,
                    kitchen: kitchenStart(),
                    ...(discount ? { discount } : {}),
               }
               if (!(await addSale(sale))) {
                    toast.error(copy.full)
                    return { ok: false, error: 'generic' }
               }
               // The kitchen ticket and the receipt at once (Settings → Printer: the receipt by itself,
               // or on a tap: Print receipt)
               if ((kitchenPaper && device) || autoPrint)
                    setJob(
                         saleJob(sale, m, locale, {
                              kitchen: kitchenPaper && device,
                              receipt: autoPrint,
                         }),
                    )
               receiptJob = saleJob(sale, m, locale, { kitchen: false, receipt: true })
          } else {
               const { tab } = charging
               const done: OfflineTab = {
                    ...tab,
                    // Paid: the guest had the food
                    rounds: tab.rounds.map((r) => ({
                         ...r,
                         kitchen: servedKitchen(r.kitchen, at),
                    })),
                    discount: discount ?? tab.discount ?? null,
                    paid: { at, receipt, total, rate: snapshot.rate, by: snapshot.cashier, cash },
               }
               if (!(await saveTab(done))) {
                    toast.error(copy.full)
                    return { ok: false, error: 'generic' }
               }
               receiptJob = tabReceiptJob(done, m, locale)
               // Settings → Printer: the receipt by itself, or on a tap: Print receipt
               if (autoPrint) setJob(receiptJob)
          }
          setPaid({ receipt, total, change, print: receiptJob, printed: autoPrint })
          return { ok: true, invoice: receipt, change }
     }

     // The kitchen's next step on an order: Start, Ready, Served
     const kitchenNext = (card: KitchenCard) => {
          const next = nextKitchen(card.kitchen, new Date().toISOString())
          void ('sale' in card.target
               ? updateSaleKitchen(card.target.sale, next)
               : updateRoundKitchen(card.target.tab, card.target.round, next))
     }

     // Pay in / pay out: kept on this device at its time
     const saveMove = async (
          move: Pick<OfflineCashMove, 'kind' | 'currency' | 'amount' | 'reason'>,
     ) => {
          if (!snapshot) return false
          const saved = await addMove({
               ...move,
               id: crypto.randomUUID(),
               organizationId: snapshot.organization.id,
               outletId: snapshot.outlet.id,
               at: new Date().toISOString(),
               by: snapshot.cashier,
          })
          if (!saved) toast.error(copy.full)
          return saved
     }

     // A dish sent offline taken off a table not paid yet (a manager or the owner), with why
     const removeDish = async (tab: OfflineTab, round: number, line: number, reason: string) => {
          if (!snapshot) return false
          const target = tab.rounds[round]
          const dish = target?.lines[line]
          if (!target || !dish) return false
          const at = new Date().toISOString()
          const rounds = tab.rounds.map((r, i) =>
               i === round
                    ? {
                           ...r,
                           lines: r.lines.filter((_, l) => l !== line),
                           removed: [
                                ...(r.removed ?? []),
                                { line: dish, at, by: snapshot.cashier, reason },
                           ],
                      }
                    : r,
          )
          if (!(await saveTab({ ...tab, rounds }))) {
               toast.error(copy.full)
               return false
          }
          if (kitchenPaper && devicePrints())
               setJob(removedJob(tab, round, dish, reason, m, locale))
          toast.success(copy.orders.removed)
          return true
     }

     // A tap on My shift: kept on this device at its time
     const shiftTap = async (step: OfflineShiftEvent['step']) => {
          if (!snapshot?.shift) return false
          const saved = await addShiftEvent({
               id: crypto.randomUUID(),
               organizationId: snapshot.organization.id,
               outletId: snapshot.outlet.id,
               staffId: snapshot.shift.staffId,
               at: new Date().toISOString(),
               step,
          })
          if (!saved) toast.error(copy.full)
          return saved
     }

     // The next to print is on the page; a moment later (the print area renders) it prints — the
     // browser waits on the print window — then the one after it. The last stays on the page
     // (Print again).
     useEffect(() => {
          if (!next) return
          const timer = window.setTimeout(() => {
               window.print()
               setPrinted(next)
               setPrinting((waiting) => waiting.slice(1))
          }, 300)
          return () => window.clearTimeout(timer)
     }, [next])

     const savedAt = snapshot ? new Date(snapshot.savedAt) : null
     const waiting = waitingCount(queue)

     return (
          <div className="min-h-dvh bg-paper px-4 py-4 sm:px-6 print:hidden">
               <header className="mb-4 flex flex-wrap items-center gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-ink text-paper">
                         <CloudOff aria-hidden className="size-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                         <h1 className="text-lg font-bold tracking-tight text-ink">{copy.title}</h1>
                         <p className="text-sm text-ink-2">
                              {[
                                   snapshot?.outlet.name,
                                   copy.subtitle,
                                   savedAt &&
                                        interpolate(copy.savedAt, {
                                             time: `${formatDay(savedAt.getTime(), locale)} ${formatTime(clockAtRestaurant(savedAt).time, locale)}`,
                                        }),
                              ]
                                   .filter(Boolean)
                                   .join(' · ')}
                         </p>
                    </div>
                    {/* This device's printer: print here or not, paper width (no test page offline) */}
                    <PrinterButton
                         offline
                         className="inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-white px-3 text-sm font-semibold text-ink hover:bg-paper"
                    />
                    {waiting > 0 && (
                         <span
                              data-testid="offline-waiting"
                              className="rounded-full bg-saffron-50 px-3 py-1 text-sm font-semibold text-ink"
                         >
                              {plural(locale, waiting, copy.waiting)}
                         </span>
                    )}
               </header>

               {online && (
                    <div
                         role="status"
                         className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-success/40 bg-white px-4 py-3 text-sm text-ink"
                    >
                         <Wifi aria-hidden className="size-4 shrink-0 text-success" />
                         <span className="min-w-0 flex-1">
                              {snapshot?.autoSync === false && waiting > 0
                                   ? copy.backOnlineManual
                                   : copy.backOnline}
                         </span>
                         {snapshot?.autoSync === false && waiting > 0 && (
                              <button
                                   type="button"
                                   onClick={() => void sync.sendAll()}
                                   disabled={sync.sending}
                                   className="h-9 rounded-xl border border-line bg-white px-3 font-semibold text-ink hover:bg-paper disabled:opacity-50"
                              >
                                   {copy.sendNow}
                              </button>
                         )}
                         <a
                              href={APP_ROUTES.pos}
                              className="inline-flex h-9 items-center gap-1 rounded-xl bg-brand-700 px-3 font-semibold text-white hover:bg-brand-800"
                         >
                              {copy.openPos}
                              <ArrowRight aria-hidden className="size-4" />
                         </a>
                    </div>
               )}

               {problem || !snapshot ? (
                    <Note className="max-w-xl">{copy.notReady[problem ?? 'none']}</Note>
               ) : (
                    <>
                         <ViewTabs
                              views={[
                                   'sell',
                                   'orders',
                                   ...(snapshot.kitchen ? (['kitchen'] as const) : []),
                                   'drawer',
                                   ...(snapshot.shift ? (['shift'] as const) : []),
                              ]}
                              current={view}
                              onPick={setView}
                              counts={{
                                   orders: queue.sales.length + queue.tabs.length,
                                   kitchen: kitchenCount(queue),
                              }}
                         />
                         {view === 'orders' ? (
                              <OfflineOrders
                                   queue={queue}
                                   kitchen={snapshot.kitchen}
                                   onPrint={setJob}
                                   canRemove={snapshot.can.removeDish}
                                   onRemove={removeDish}
                              />
                         ) : view === 'kitchen' ? (
                              <OfflineKitchenBoard queue={queue} onNext={kitchenNext} />
                         ) : (view === 'sell' || view === 'drawer') && !drawer && snapshot.shift ? (
                              // Staff not clocked in: their drawer opens with Clock in (My shift)
                              <Note className="max-w-xl">
                                   <span className="block">{copy.notReady.drawerClosedShift}</span>
                                   <button
                                        type="button"
                                        onClick={() => setView('shift')}
                                        className="mt-3 h-10 rounded-xl bg-brand-700 px-4 font-semibold text-white hover:bg-brand-800"
                                   >
                                        {staffMessages.myShift.clockIn}
                                   </button>
                              </Note>
                         ) : view === 'drawer' ? (
                              <OfflineDrawer
                                   drawer={drawer}
                                   currencies={snapshot.currencies}
                                   moves={queue.moves}
                                   onMove={saveMove}
                              />
                         ) : view === 'shift' && snapshot.shift && now?.shift ? (
                              <OfflineMyShift
                                   shift={snapshot.shift}
                                   now={{ ...now, shift: now.shift }}
                                   carry={carry}
                                   onTap={shiftTap}
                              />
                         ) : !drawer ? (
                              <Note className="max-w-xl">
                                   {snapshot.shift
                                        ? copy.notReady.drawerClosedShift
                                        : copy.notReady.drawerClosed}
                              </Note>
                         ) : (
                              <>
                                   {entries.length > 0 && (
                                        <OfflineTableStrip
                                             entries={entries}
                                             current={entry ? entry.table.id : 'new'}
                                             onPick={setCurrent}
                                        />
                                   )}
                                   {entry ? (
                                        <OrderPad
                                             key={`table-${entry.table.id}`}
                                             pad={{
                                                  tableId: entry.table.id,
                                                  categories: snapshot.categories,
                                                  kitchen: snapshot.kitchen,
                                                  taxes: entry.tab?.taxes ?? snapshot.taxes.dine_in,
                                             }}
                                             cartKey={`offline-table-${entry.table.id}`}
                                             sentTo={tableName(entry.table.label)}
                                             ticketLabel={tableName(entry.table.label)}
                                             ticketTop={
                                                  <TableTicketTop
                                                       name={tableName(entry.table.label)}
                                                       entry={entry}
                                                       lines={entry.bill?.lines ?? []}
                                                  />
                                             }
                                             ticketIdle={
                                                  <TableTicketIdle
                                                       totals={entry.bill?.totals ?? null}
                                                       onCharge={() => chargeTable(entry)}
                                                  />
                                             }
                                             orderType="dine_in"
                                             doneHref=""
                                             onSend={(ticket) => sendRound(entry, ticket)}
                                        />
                                   ) : (
                                        <>
                                             <div
                                                  role="group"
                                                  aria-label={m.pos.saleType.label}
                                                  className="mb-3 inline-flex rounded-xl border border-line bg-white p-1"
                                             >
                                                  {(['takeaway', 'dine_in'] as const).map((t) => (
                                                       <button
                                                            key={t}
                                                            type="button"
                                                            aria-pressed={type === t}
                                                            onClick={() => setType(t)}
                                                            className={cn(
                                                                 'h-9 rounded-lg px-4 text-sm font-semibold',
                                                                 type === t
                                                                      ? 'bg-brand-700 text-white'
                                                                      : 'text-ink hover:bg-paper',
                                                            )}
                                                       >
                                                            {t === 'dine_in'
                                                                 ? m.pos.saleType.dining
                                                                 : m.pos.saleType.takeaway}
                                                       </button>
                                                  ))}
                                             </div>
                                             <OrderPad
                                                  key="new"
                                                  pad={{
                                                       tableId: null,
                                                       categories: snapshot.categories,
                                                       kitchen: snapshot.kitchen,
                                                       taxes: snapshot.taxes[type],
                                                  }}
                                                  cartKey="offline"
                                                  sentTo={typeName}
                                                  ticketLabel={interpolate(copy.payTitle, {
                                                       name: typeName,
                                                  })}
                                                  charge
                                                  orderType={type}
                                                  askGuestTag
                                                  doneHref=""
                                                  onSend={onSend}
                                             />
                                        </>
                                   )}
                              </>
                         )}
                    </>
               )}

               {snapshot && charging && (
                    <TokScanModal
                         title={charging.title}
                         placement="center"
                         size="md"
                         isOpen
                         onOpenChange={(open) => {
                              if (!open) close(false)
                         }}
                    >
                         <ModalBody className="space-y-3 pb-5">
                              <OfflineDiscountBox
                                   can={snapshot.can}
                                   value={discount}
                                   onChange={setDiscount}
                              />
                              <PaymentPanel
                                   key={chargeTotal}
                                   sessionId={0}
                                   total={chargeTotal}
                                   rate={snapshot.rate}
                                   drawerOpen
                                   rielInDrawer={drawer?.khr ?? 0}
                                   methods={['cash']}
                                   submit={submit}
                                   onPaid={() => close(true)}
                              />
                         </ModalBody>
                    </TokScanModal>
               )}

               {paid && (
                    <PaidOffline
                         paid={paid}
                         onPrint={() => setJob(paid.print)}
                         onNext={() => setPaid(null)}
                    />
               )}

               {sync.alert && <SyncAlert problem={sync.alert} onClose={sync.closeAlert} />}
               {sync.ask !== null && !sync.alert && (
                    <SyncAsk count={sync.ask} onSend={sync.sendAsked} onLater={sync.closeAsk} />
               )}

               {snapshot &&
                    job &&
                    createPortal(
                         <div data-print-root>
                              {/* Only this prints: the screen behind is hidden on paper */}
                              <style>
                                   {
                                        '@media print { body > :not([data-print-root]) { display: none !important; } }'
                                   }
                              </style>
                              <OfflinePrint job={job} snapshot={snapshot} />
                         </div>,
                         document.body,
                    )}
          </div>
     )
}

/** The sale being charged: its lines from the saved menu, taxes and totals */
type Draft = Pick<OfflineSale, 'lines' | 'taxes' | 'totals'>

/** Paid offline: the total, the change to give back, Print receipt (again), Next sale */
function PaidOffline({
     paid,
     onPrint,
     onNext,
}: {
     paid: Paid
     onPrint: () => void
     onNext: () => void
}) {
     const { m } = useTranslations('billing')
     const copy = m.offline
     const { change } = paid
     return (
          <TokScanModal
               title={copy.paidTitle}
               placement="center"
               size="sm"
               isOpen
               onOpenChange={(open) => {
                    if (!open) onNext()
               }}
          >
               <ModalBody className="space-y-4 pb-5 text-center">
                    <CircleCheck aria-hidden className="mx-auto size-12 text-success" />
                    <p>
                         <span className="tabular block text-3xl font-bold text-ink">
                              {formatMoney(paid.total, 'USD', { cents: true })}
                         </span>
                         <span className="text-sm text-ink-2">{m.methods.cash}</span>
                    </p>
                    {(change.usd > 0 || change.khr > 0) && (
                         <p className="rounded-2xl bg-saffron-50 px-4 py-3 text-base font-semibold text-ink">
                              {interpolate(m.desk.giveBack, {
                                   amount: cashPair(change.usd, change.khr),
                              })}
                         </p>
                    )}
                    <p className="text-sm text-ink-2">
                         {interpolate(copy.paidBody, { receipt: paid.receipt })}
                    </p>
                    <div className="grid gap-2 sm:grid-cols-2">
                         <button
                              type="button"
                              onClick={onPrint}
                              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-line px-4 text-sm font-semibold text-ink hover:bg-paper"
                         >
                              <Printer aria-hidden className="size-4" />
                              {paid.printed ? copy.printAgain : m.pos.paid.print}
                         </button>
                         <button
                              type="button"
                              autoFocus
                              onClick={onNext}
                              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800"
                         >
                              {copy.nextSale}
                              <ArrowRight aria-hidden className="size-4" />
                         </button>
                    </div>
               </ModalBody>
          </TokScanModal>
     )
}

/** Orders still in the kitchen (made offline, not served yet) */
const kitchenCount = (queue: ReturnType<typeof useOfflineQueue>) =>
     queue.sales.filter((s) => s.kitchen && s.kitchen.status !== 'served').length +
     queue.tabs
          .filter((t) => !t.paid)
          .flatMap((t) => t.rounds)
          .filter((r) => r.kitchen && r.kitchen.status !== 'served').length

const VIEW_ICON = {
     sell: ShoppingBag,
     orders: ListOrdered,
     kitchen: ChefHat,
     drawer: Wallet,
     shift: Clock,
}

/** The register's tabs: Sell, Orders, Kitchen (branches with the Kitchen Display), My shift */
function ViewTabs({
     views,
     current,
     onPick,
     counts,
}: {
     views: View[]
     current: View
     onPick: (view: View) => void
     counts: { orders: number; kitchen: number }
}) {
     const { m } = useTranslations('billing')
     return (
          <div
               role="tablist"
               aria-label={m.offline.title}
               className="mb-4 inline-flex flex-wrap gap-1 rounded-2xl border border-line bg-white p-1"
          >
               {views.map((view) => {
                    const Icon = VIEW_ICON[view]
                    const count = view === 'orders' || view === 'kitchen' ? counts[view] : 0
                    return (
                         <button
                              key={view}
                              type="button"
                              role="tab"
                              aria-selected={current === view}
                              data-view={view}
                              onClick={() => onPick(view)}
                              className={cn(
                                   'inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold',
                                   current === view
                                        ? 'bg-ink text-paper'
                                        : 'text-ink hover:bg-paper',
                              )}
                         >
                              <Icon aria-hidden className="size-4" />
                              {m.offline.views[view]}
                              {count > 0 && (
                                   <span
                                        className={cn(
                                             'tabular rounded-full px-1.5 text-xs',
                                             current === view
                                                  ? 'bg-paper text-ink'
                                                  : 'bg-saffron-50 text-ink',
                                        )}
                                   >
                                        {count}
                                   </span>
                              )}
                         </button>
                    )
               })}
          </div>
     )
}
