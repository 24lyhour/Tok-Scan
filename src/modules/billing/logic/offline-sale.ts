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
export const OFFLINE_SNAPSHOT_VERSION = 2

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

/**
 * What the POS saves on the device each time it opens online: enough to sell with no internet —
 * the branch, the menu (no photos: they can't load offline), taxes, the Riel rate, the drawer,
 * the tables and the bills open on them.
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
     /** Cash is switched on for the POS, and the cashier's own drawer is open */
     cashOn: boolean
     drawerOpen: boolean
     /** Riel the drawer held (change in Riel can't be more) */
     rielInDrawer: number
}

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
     /** The last try failed: why (shown on the POS) */
     problem?: OfflineSendProblem
}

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
     tab: Pick<OfflineTab, 'online' | 'rounds' | 'taxes'>,
     locale: Locale,
): { lines: BillLine[]; totals: BillTotals } {
     const orders = [
          ...(tab.online?.orders ?? []),
          ...tab.rounds.map((round, i) => roundOrder(round, i, tab.taxes, locale)),
     ]
     return {
          lines: billLines(orders),
          totals: withDiscount(billTotals(orders), tab.online?.discount ?? 0),
     }
}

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
          rounds: tab.rounds,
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

/** The snapshot can still sell: right version, not too old, the drawer was open, cash is on */
export function snapshotProblem(
     snapshot: OfflineSnapshot | null,
     now: number,
): 'none' | 'old' | 'drawerClosed' | 'cashOff' | null {
     if (!snapshot || snapshot.v !== OFFLINE_SNAPSHOT_VERSION) return 'none'
     const age = now - new Date(snapshot.savedAt).getTime()
     if (!(age >= 0) || age > OFFLINE_SNAPSHOT_MAX_DAYS * 24 * 3600 * 1000) return 'old'
     if (!snapshot.cashOn) return 'cashOff'
     if (!snapshot.drawerOpen) return 'drawerClosed'
     return null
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
     const { id, outletId, at, type, guestTag, note, lines, taxes, rate, by, cash } = sale
     const { received, receivedKhr, changeIn } = cash
     return {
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
