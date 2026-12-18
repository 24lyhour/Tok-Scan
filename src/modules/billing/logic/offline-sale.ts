/**
 * Offline sales (POS with no internet, decided 2026-12-16), pure: what the POS keeps on the device
 * while online (the snapshot), a sale made with no internet, a table served with no internet (its
 * rounds and its bill), their totals and temporary receipt numbers. Shared by the offline register
 * (browser) and the server that saves them once the internet is back.
 */
import type { GuestMenuCategory } from '@/modules/catalog/rules'
import { lineTotal, type Totals, orderTotals, type TaxSettings } from '@/modules/ordering/rules'
import type { Locale } from '@/shared/i18n/locales'
import { pickText, type TranslatedText } from '@/shared/i18n/translated-text'

import {
     type BillLine,
     billLines,
     type BillOrder,
     type BillTotals,
     billTotals,
     type ChangeMode,
     withDiscount,
} from './bill'

/** Bumped when the snapshot's shape changes: an older one is ignored (open the POS online again) */
export const OFFLINE_SNAPSHOT_VERSION = 4

/** A saved menu older than this can't sell (prices and dishes may have changed too much) */
export const OFFLINE_SNAPSHOT_MAX_DAYS = 7

/** At most this many sales wait on one device (the register stops: send them first) */
export const OFFLINE_QUEUE_MAX = 300

/**
 * A table of the branch, as the POS last saw it online: with the bill of the guests seated there
 * (`open`: their visit, the orders not paid yet, its % discount), or free (null)
 */
export type OfflineTable = {
     id: number
     label: string
     open: OfflineOpenBill | null
}

/** A table's visit open online: what is still to pay on it (names in the POS's language) */
export type OfflineOpenBill = {
     sessionId: number
     startedAt: string
     orders: BillOrder[]
     discount: number
}

/** Cash in dollars and in Riel (each counted on its own) */
export type OfflineCash = { usd: number; khr: number }

/**
 * My shift as the POS saw it last (staff signed in on this device only; decided 2026-12-17): on
 * shift since when, on a break, the breaks taken — and how their cash drawer can open at clock in
 * (the cash the last shift left), in the branch's drawer currencies. Their PIN is never kept.
 */
export type OfflineShift = {
     staffId: number
     name: string
     /** Takes payments: their cash drawer opens at clock in and is counted at clock out */
     takesCash: boolean
     onShift: boolean
     since: string | null
     onBreak: boolean
     breakSince: string | null
     breaks: number
     maxBreaks: number
     /** The cash the last shift left in a closed drawer (clock in goes on from it), or none */
     carry: { id: number; by: string; left: OfflineCash } | null
     currencies: { usd: boolean; khr: boolean }
}

/**
 * What the POS saves on the device each time it opens online: enough to sell with no internet —
 * the branch, the menu (no photos: they can't load offline), taxes, the Riel rate, the drawer,
 * the tables and the bills open on them, and My shift.
 */
export type OfflineSnapshot = {
     v: typeof OFFLINE_SNAPSHOT_VERSION
     savedAt: string
     locale: Locale
     organization: { id: number; name: string }
     outlet: {
          id: number
          name: string
          address: string | null
          phone: string | null
          vatTin: string | null
     }
     /** Who is selling (the receipt's Cashier) */
     cashier: string
     categories: GuestMenuCategory[]
     /** The branch uses the Kitchen Display: a kitchen ticket is printed for each sale */
     kitchen: boolean
     /** New sale starts on Dining when the POS has no tables (guests sit where they like) */
     tablesOn: boolean
     /** The tables (none when the POS has no tables), with their open bills */
     tables: OfflineTable[]
     taxes: { takeaway: TaxSettings; dine_in: TaxSettings }
     /** KHR per USD (0 = no Riel) */
     rate: number
     /** Cash is switched on for the POS */
     cashOn: boolean
     /** The currencies the branch's drawer counts */
     currencies: { usd: boolean; khr: boolean }
     /** The cashier's own drawer: the cash it should hold (null: closed) */
     drawer: OfflineCash | null
     /** My shift (staff signed in on this device; null for the owner) */
     shift: OfflineShift | null
     /**
      * What this person may do by themselves with no internet (a manager's PIN can't be checked
      * offline): a discount up to 10 %, a bigger one, remove a dish sent to the kitchen
      */
     can: { discount: boolean; bigDiscount: boolean; removeDish: boolean }
     /**
      * Settings → Printer / Offline (decided 2026-12-17): print the receipt by itself after each sale, send the
      * sales by themselves once the internet is back. Missing in a snapshot saved before: both on
      * (what the offline POS did then)
      */
     autoPrint?: boolean
     autoSync?: boolean
     /**
      * Settings → Printer → Kitchen tickets (decided 2026-12-18): a branch with no Kitchen Display
      * prints the kitchen's paper ticket with no internet too (sent once back, it isn't printed
      * again). Missing: off (as before)
      */
     kitchenPaper?: boolean
}

/** A % discount given with no internet, and why */
export type OfflineDiscount = { percent: number; reason: string }

/** Pay in / pay out on the drawer with no internet, waiting on the device until it is sent */
export type OfflineCashMove = {
     id: string
     organizationId: number
     outletId: number
     at: string
     kind: 'in' | 'out'
     currency: 'USD' | 'KHR'
     amount: number
     reason: string
     by: string
     problem?: OfflineSendProblem
}

/** What the device sends for a pay in / out (offlineMoveSchema): without its local fields */
export function offlineMoveInput(move: OfflineCashMove) {
     const { id, outletId, at, kind, currency, amount, reason, by } = move
     return { id, outletId, at, kind, currency, amount, reason, by }
}

/** How far the kitchen got with an offline sale or round (the offline POS's Kitchen tab) */
export type OfflineKitchenStatus = 'pending' | 'preparing' | 'ready' | 'served'

export type OfflineKitchen = {
     status: OfflineKitchenStatus
     preparingAt?: string
     readyAt?: string
     servedAt?: string
}

/** The kitchen's next step: Start (cooking), Ready, Served — each with its time */
export function nextKitchen(kitchen: OfflineKitchen, at: string): OfflineKitchen {
     if (kitchen.status === 'pending') return { ...kitchen, status: 'preparing', preparingAt: at }
     if (kitchen.status === 'preparing') return { ...kitchen, status: 'ready', readyAt: at }
     if (kitchen.status === 'ready') return { ...kitchen, status: 'served', servedAt: at }
     return kitchen
}

/** Served now (a table paid offline: the guest had the food), keeping the times it had */
export const servedKitchen = (kitchen: OfflineKitchen | undefined, at: string) =>
     kitchen && kitchen.status !== 'served'
          ? { ...kitchen, status: 'served' as const, servedAt: at }
          : kitchen

/** One dish sold offline: a copy of the dish as the POS charged it */
export type OfflineSaleLine = {
     dish: number
     name: TranslatedText
     options: { group: TranslatedText; choice: TranslatedText; priceDelta: number }[]
     unitPrice: number
     quantity: number
     note: string
}

/**
 * Why a sale couldn't be sent yet (it stays on the device and is tried again). `billChanged`
 * (tables only): the table's bill online isn't what the guest paid offline — its rounds are saved,
 * the payment is taken on the POS by hand (never tried again).
 */
export type OfflineSendProblem =
     'drawerClosed' | 'wrongBranch' | 'signedOut' | 'failed' | 'billChanged'

/** A sale made with no internet, waiting on the device until it is sent */
export type OfflineSale = {
     /** The device's id for it (the server saves each id once) */
     id: string
     /** Temporary receipt number: OFF-<device>-<n> */
     receipt: string
     organizationId: number
     outletId: number
     /** When it was sold (ISO) */
     at: string
     type: 'takeaway' | 'dine_in'
     guestTag: string
     note: string
     lines: OfflineSaleLine[]
     taxes: TaxSettings
     totals: Totals
     rate: number
     by: string
     cash: {
          received: number
          receivedKhr: number
          changeIn: ChangeMode
          change: { usd: number; khr: number }
     }
     /** Branches with the Kitchen Display: how far the kitchen got (none: handed over at once) */
     kitchen?: OfflineKitchen
     /** A % discount on it (`totals` is before it: see saleBillTotals) */
     discount?: OfflineDiscount
     /** The last try failed: why (shown on the POS) */
     problem?: OfflineSendProblem
}

/** A sale's bill: its totals with its % discount (Subtotal → Discount → Service → VAT) */
export const saleBillTotals = (sale: Pick<OfflineSale, 'totals' | 'discount'>): BillTotals =>
     withDiscount({ ...sale.totals, discount: 0 }, sale.discount?.percent ?? 0)

/** A sale's money: its lines with the POS's taxes for that sale type (as the server prices it) */
export function offlineTotals(
     lines: readonly Pick<OfflineSaleLine, 'unitPrice' | 'quantity'>[],
     taxes: TaxSettings,
): Totals {
     return orderTotals(
          lines.map((l) => ({ lineTotal: lineTotal(l.unitPrice, l.quantity) })),
          taxes,
     )
}

/** One "Send to kitchen" at a table with no internet: saved as its own order once sent */
export type OfflineRound = {
     /** The device's id for it (the server saves each id once) */
     id: string
     at: string
     lines: OfflineSaleLine[]
     note: string
     by: string
     /** Branches with the Kitchen Display: how far the kitchen got (none: served at once) */
     kitchen?: OfflineKitchen
     /** Dishes taken off it after it went to the kitchen (a manager or the owner), and why */
     removed?: { line: OfflineSaleLine; at: string; by: string; reason: string }[]
}

/** How the guest paid a table with no internet: cash, at the bill shown then */
export type OfflineTabPayment = {
     at: string
     /** Temporary receipt number: OFF-<device>-<n> */
     receipt: string
     total: number
     rate: number
     by: string
     cash: OfflineSale['cash']
}

/**
 * A table served with no internet, waiting on the device until it is sent: the bill that was open
 * online when the internet went (`online`, or null — the guests sat down offline), the rounds sent
 * to the kitchen since, and the cash payment once paid. Not paid when the internet is back: its
 * rounds are sent and the table carries on on the POS.
 */
export type OfflineTab = {
     id: string
     organizationId: number
     outletId: number
     table: { id: number; label: string }
     online: OfflineOpenBill | null
     startedAt: string
     /** The service charge and VAT on its rounds (the branch's Dine-in taxes, as saved) */
     taxes: TaxSettings
     rounds: OfflineRound[]
     /** A % discount given offline: replaces the visit's (null / none: the visit's own) */
     discount?: OfflineDiscount | null
     paid: OfflineTabPayment | null
     problem?: OfflineSendProblem
}

/** A round as a bill order (served: the kitchen had its printed ticket) */
function roundOrder(
     round: OfflineRound,
     index: number,
     taxes: TaxSettings,
     locale: Locale,
): BillOrder {
     const items = round.lines.map((line) => ({
          name: pickText(line.name, locale),
          options: line.options.map((o) => pickText(o.choice, locale)),
          quantity: line.quantity,
          lineTotal: lineTotal(line.unitPrice, line.quantity),
     }))
     return {
          // Not saved yet: no id, no order number
          id: -(index + 1),
          number: `OFF-${String(index + 1).padStart(4, '0')}`,
          status: 'served',
          items,
          ...orderTotals(items, taxes),
     }
}

/**
 * A table's bill with no internet, as the server will bill it once sent: what was open online plus
 * the rounds sent offline, the visit's % discount on all of it (Subtotal → Discount → Service →
 * VAT, like every bill).
 */
export function tabBill(
     tab: Pick<OfflineTab, 'online' | 'rounds' | 'taxes'> & { discount?: OfflineDiscount | null },
     locale: Locale,
): { lines: BillLine[]; totals: BillTotals } {
     const orders = [
          ...(tab.online?.orders ?? []),
          ...tab.rounds.flatMap((round, i) =>
               round.lines.length ? [roundOrder(round, i, tab.taxes, locale)] : [],
          ),
     ]
     return {
          lines: billLines(orders),
          totals: withDiscount(
               billTotals(orders),
               tab.discount?.percent ?? tab.online?.discount ?? 0,
          ),
     }
}

/** The % discount a bill gets with no internet: what this person may give by themselves */
export function offlineDiscountProblem(
     percent: number,
     can: OfflineSnapshot['can'],
): 'invalid' | 'notAllowed' | null {
     if (
          !(percent >= 0 && percent <= 100) ||
          Math.abs(percent * 100 - Math.round(percent * 100)) > 1e-6
     )
          return 'invalid'
     if (percent > 10 ? !can.bigDiscount : !can.discount) return 'notAllowed'
     return null
}

/** When a table's last step was made offline: paid, else its last round */
export const offlineTabTime = (tab: Pick<OfflineTab, 'paid' | 'rounds' | 'startedAt'>) =>
     tab.paid?.at ?? tab.rounds.at(-1)?.at ?? tab.startedAt

/** What the device sends for a table (offlineTabSchema): the tab without its local fields */
export function offlineTabInput(tab: OfflineTab) {
     return {
          id: tab.id,
          outletId: tab.outletId,
          table: tab.table.id,
          online: tab.online
               ? { sessionId: tab.online.sessionId, orders: tab.online.orders.map((o) => o.id) }
               : null,
          taxes: tab.taxes,
          rounds: tab.rounds.map(({ id, at, lines, note, by, kitchen, removed }) => ({
               id,
               at,
               lines,
               note,
               by,
               ...(kitchen ? { kitchen } : {}),
               ...(removed?.length ? { removed } : {}),
          })),
          discount: tab.discount ?? null,
          paid: tab.paid
               ? {
                      at: tab.paid.at,
                      total: tab.paid.total,
                      rate: tab.paid.rate,
                      by: tab.paid.by,
                      cash: {
                           received: tab.paid.cash.received,
                           receivedKhr: tab.paid.cash.receivedKhr,
                           changeIn: tab.paid.cash.changeIn,
                      },
                 }
               : null,
     }
}

/**
 * The tables on the offline register: each with what is on it now — the table's tab started on
 * this device (not paid yet), else the bill that was open online (unless a tab here paid it), else
 * free
 */
export function offlineTables(
     tables: readonly OfflineTable[],
     tabs: readonly OfflineTab[],
): { table: OfflineTable; tab: OfflineTab | null; online: OfflineOpenBill | null }[] {
     const paidOnline = new Set(
          tabs.flatMap((t) => (t.paid && t.online ? [t.online.sessionId] : [])),
     )
     return tables.map((table) => {
          const tab = tabs.find((t) => t.table.id === table.id && !t.paid) ?? null
          const online =
               tab?.online ??
               (tab || !table.open || paidOnline.has(table.open.sessionId) ? null : table.open)
          return { table, tab, online }
     })
}

/**
 * The temporary receipt number of an offline sale: OFF-<4 letters of this device>-<n>, n counted
 * on the device (0001, 0002 …). The real invoice number comes once it is sent.
 */
export function offlineReceiptNumber(device: string, n: number): string {
     const tag = (device.replace(/[^a-z0-9]/gi, '').slice(0, 4) || 'POS').toUpperCase()
     return `OFF-${tag}-${String(Math.max(1, Math.floor(n))).padStart(4, '0')}`
}

/**
 * The snapshot can still be used: right version, not too old, cash is on. (A closed drawer only
 * stops selling: staff can still clock in on My shift, which opens it.)
 */
export function snapshotProblem(
     snapshot: OfflineSnapshot | null,
     now: number,
): 'none' | 'old' | 'cashOff' | null {
     if (!snapshot || snapshot.v !== OFFLINE_SNAPSHOT_VERSION) return 'none'
     const age = now - new Date(snapshot.savedAt).getTime()
     if (!(age >= 0) || age > OFFLINE_SNAPSHOT_MAX_DAYS * 24 * 3600 * 1000) return 'old'
     if (!snapshot.cashOn) return 'cashOff'
     return null
}

/* ───────── My shift with no internet ───────── */

/** How the drawer opens at an offline clock in: from the last shift's cash, or new */
export type OfflineDrawerStart = {
     start: 'carry' | 'new'
     fromDrawerId: number | null
     usd: number
     khr: number
}

/** The drawer counted at an offline clock out (all of it stays for the next shift) */
export type OfflineDrawerCount = { countedUsd: number; countedKhr: number; note: string }

/** One tap on My shift with no internet, waiting on the device until it is sent */
export type OfflineShiftEvent = {
     id: string
     organizationId: number
     outletId: number
     staffId: number
     /** When it was tapped (ISO) */
     at: string
     step:
          | { kind: 'clockIn'; drawer: OfflineDrawerStart | null }
          | { kind: 'break'; on: boolean }
          | { kind: 'clockOut'; drawer: OfflineDrawerCount | null }
     problem?: OfflineSendProblem
}

/** What the device sends for a shift tap (offlineShiftSchema): without its local fields */
export function offlineShiftInput(event: OfflineShiftEvent) {
     const { id, outletId, staffId, at, step } = event
     return { id, outletId, staffId, at, step }
}

/** The cash a payment left in the drawer: received less the change given, per currency */
const cashNet = (cash: OfflineSale['cash']): OfflineCash => ({
     usd: cash.received - cash.change.usd,
     khr: cash.receivedKhr - cash.change.khr,
})

/** My shift and the drawer now, on this device: the snapshot, then each offline tap and sale */
export type OfflineShiftNow = {
     shift: OfflineShift | null
     /** The cashier's drawer now: the cash it should hold (null: closed) */
     drawer: OfflineCash | null
}

/**
 * My shift and the drawer as they are now with no internet: what the POS saved, then — in time
 * order — each clock in (opens the drawer with its starting cash), break, clock out (closes it),
 * each cash payment taken while the drawer is open (received less change) and each pay in / out.
 * Only the waiting
 * ones count: those sent are in the snapshot already.
 */
export function offlineShiftNow(
     snapshot: Pick<OfflineSnapshot, 'shift' | 'drawer'>,
     waiting: {
          events: readonly OfflineShiftEvent[]
          sales: readonly Pick<OfflineSale, 'at' | 'cash'>[]
          tabs: readonly Pick<OfflineTab, 'paid'>[]
          moves?: readonly Pick<OfflineCashMove, 'at' | 'kind' | 'currency' | 'amount'>[]
     },
): OfflineShiftNow {
     const own = snapshot.shift
          ? waiting.events.filter((e) => e.staffId === snapshot.shift!.staffId)
          : []
     type Step =
          { at: string; event: OfflineShiftEvent } | { at: string; cash: OfflineSale['cash'] }
     const steps: Step[] = [
          ...own.map((event) => ({ at: event.at, event })),
          ...waiting.sales.map((s) => ({ at: s.at, cash: s.cash })),
          ...waiting.tabs.flatMap((t) => (t.paid ? [{ at: t.paid.at, cash: t.paid.cash }] : [])),
          // Pay in / out: cash in or out of the drawer, in its currency
          ...(waiting.moves ?? []).map((mv) => {
               const sign = mv.kind === 'in' ? 1 : -1
               const usd = mv.currency === 'USD' ? sign * mv.amount : 0
               const khr = mv.currency === 'KHR' ? sign * mv.amount : 0
               return {
                    at: mv.at,
                    cash: {
                         received: usd,
                         receivedKhr: khr,
                         changeIn: 'usd' as const,
                         change: { usd: 0, khr: 0 },
                    },
               }
          }),
     ].sort((a, b) => a.at.localeCompare(b.at))

     let shift = snapshot.shift ? { ...snapshot.shift } : null
     let drawer = snapshot.drawer ? { ...snapshot.drawer } : null
     for (const step of steps) {
          if ('cash' in step) {
               if (drawer) {
                    const net = cashNet(step.cash)
                    drawer = {
                         usd: Math.round((drawer.usd + net.usd) * 100) / 100,
                         khr: Math.round(drawer.khr + net.khr),
                    }
               }
               continue
          }
          const { step: tap, at } = step.event
          if (!shift) continue
          if (tap.kind === 'clockIn') {
               if (shift.onShift) continue
               shift = {
                    ...shift,
                    onShift: true,
                    since: at,
                    onBreak: false,
                    breakSince: null,
                    breaks: 0,
               }
               if (tap.drawer && !drawer) drawer = { usd: tap.drawer.usd, khr: tap.drawer.khr }
          } else if (tap.kind === 'break') {
               if (!shift.onShift || shift.onBreak === tap.on) continue
               if (tap.on && shift.breaks >= shift.maxBreaks) continue
               shift = tap.on
                    ? { ...shift, onBreak: true, breakSince: at, breaks: shift.breaks + 1 }
                    : { ...shift, onBreak: false, breakSince: null }
          } else {
               if (!shift.onShift) continue
               shift = { ...shift, onShift: false, since: null, onBreak: false, breakSince: null }
               // Counted and closed with the shift (the cash stays for the next one)
               if (tap.drawer) drawer = null
          }
     }
     return { shift, drawer }
}

/** The saved menu with no photos (they can't load with no internet, and keep the copy small) */
export function withoutPhotos(categories: readonly GuestMenuCategory[]): GuestMenuCategory[] {
     return categories.map((c) => ({
          ...c,
          dishes: c.dishes.map((d) => ({ ...d, photo: null, description: null })),
     }))
}

/** What the device sends for a sale (offlineSaleSchema): the sale without its local fields */
export function offlineSaleInput(sale: OfflineSale) {
     const { id, outletId, at, type, guestTag, note, lines, taxes, rate, by, cash, kitchen } = sale
     const { received, receivedKhr, changeIn } = cash
     return {
          ...(kitchen ? { kitchen } : {}),
          ...(sale.discount ? { discount: sale.discount } : {}),
          id,
          outletId,
          at,
          type,
          guestTag,
          note,
          lines,
          taxes,
          rate,
          by,
          cash: { received, receivedKhr, changeIn },
     }
}

/**
 * The ticket's items as an offline sale's lines: each dish and its picked choices copied from the
 * saved menu (names in every language, the price added by each choice). An item whose dish isn't
 * on the saved menu any more is left out.
 */
export function offlineLines(
     items: readonly {
          dish: number
          choices: readonly { group: number; choice: number }[]
          unitPrice: number
          quantity: number
          note: string
     }[],
     categories: readonly GuestMenuCategory[],
): OfflineSaleLine[] {
     const dishes = new Map(categories.flatMap((c) => c.dishes.map((d) => [d.id, d] as const)))
     return items.flatMap((item) => {
          const dish = dishes.get(item.dish)
          if (!dish) return []
          const options = item.choices.flatMap((c) => {
               const group = dish.optionGroups[c.group]
               const choice = group?.choices[c.choice]
               return group && choice
                    ? [{ group: group.name, choice: choice.name, priceDelta: choice.priceDelta }]
                    : []
          })
          return [
               {
                    dish: dish.id,
                    name: dish.name,
                    options,
                    unitPrice: item.unitPrice,
                    quantity: item.quantity,
                    note: item.note,
               },
          ]
     })
}
