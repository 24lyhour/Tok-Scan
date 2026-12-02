/**
 * The Sales summary's transactions: every order of the chosen business days, filtered by status
 * (all · sales · cancelled), search (order number, table, staff), shift, time of day and staff —
 * with the totals of what the filter shows, pure. The filters live in the page address (?tab=&q=
 * &txShift=&txFrom=&txTo=&staff=&page=), next to the report's own (from, to, scope).
 */
import { listHref, type ListQuery, parseListQuery } from '@/shared/lib/list-query'

import { shiftToken } from './export-sheets'
import { SOLD_STATUSES } from './sales-report'
import type { SummaryOrder } from './sales-summary'

export const TRANSACTION_TABS = ['all', 'sales', 'cancelled'] as const
export type TransactionTab = (typeof TRANSACTION_TABS)[number]

/** Staff filter value for orders nobody served */
export const NOBODY = '-'
/** Rows per page the reader can pick; the first default is TRANSACTIONS_PAGE_SIZE */
export const TRANSACTIONS_PAGE_SIZES = [10, 25, 50, 100] as const
export const TRANSACTIONS_PAGE_SIZE = 25

export type TransactionsQuery = ListQuery<TransactionTab> & {
     /** shiftToken, '' = every shift */
     shift: string
     /** Placed from / until this time of day, "HH:MM" at the restaurant; '' = no limit */
     fromTime: string
     toTime: string
     /** A staff name, NOBODY, or '' = everyone */
     staff: string
     /** Rows per page (one of TRANSACTIONS_PAGE_SIZES) */
     size: number
}

type Params = Record<string, string | string[] | undefined>
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)

const HH_MM = /^([01]\d|2[0-3]):[0-5]\d$/
const timeParam = (v: string | string[] | undefined) => {
     const value = (one(v) ?? '').trim()
     return HH_MM.test(value) ? value : ''
}
const minutesOf = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))

/** Minute of the day at the restaurant (Phnom Penh, UTC+7 all year): 14:05 → 845 */
export const minuteOfDay = (ms: number) =>
     Math.floor(((((ms + 7 * 3_600_000) % 86_400_000) + 86_400_000) % 86_400_000) / 60_000)

/**
 * Is this minute of the day in [from, to)? Either end may be '' (start / end of the day). When
 * `from` is after `to` the window runs past midnight: 22:00–02:00 keeps 23:30 and 01:15.
 */
export function inTimeWindow(minute: number, from: string, to: string): boolean {
     if (!from && !to) return true
     const start = from ? minutesOf(from) : 0
     const end = to ? minutesOf(to) : 24 * 60
     return start <= end ? minute >= start && minute < end : minute >= start || minute < end
}

export const parseTransactionsQuery = (params: Params): TransactionsQuery => {
     const size = Number(one(params.size))
     return {
          ...parseListQuery(params, TRANSACTION_TABS),
          shift: (one(params.txShift) ?? '').slice(0, 40),
          fromTime: timeParam(params.txFrom),
          toTime: timeParam(params.txTo),
          staff: (one(params.staff) ?? '').slice(0, 80),
          size: (TRANSACTIONS_PAGE_SIZES as readonly number[]).includes(size)
               ? size
               : TRANSACTIONS_PAGE_SIZE,
     }
}

/** The page address with these transaction filters (the report's own filters in `keep`) */
export const transactionsHref = (
     base: string,
     keep: Record<string, string | undefined>,
     query: TransactionsQuery,
     change: Partial<TransactionsQuery> = {},
) => {
     const q = { ...query, page: 1, ...change }
     return listHref(base, {
          ...keep,
          tab: q.tab,
          q: q.q,
          txShift: q.shift,
          txFrom: q.fromTime,
          txTo: q.toTime,
          staff: q.staff,
          size: q.size === TRANSACTIONS_PAGE_SIZE ? undefined : q.size,
          page: q.page,
     })
}

const cents = (amount: number) => Math.round(amount * 100) / 100
const sumOf = (orders: readonly SummaryOrder[], value: (o: SummaryOrder) => number) =>
     cents(orders.reduce((total, o) => total + value(o), 0))
const isSale = (o: SummaryOrder) => SOLD_STATUSES.includes(o.status)

/** What the filtered transactions add up to: sales apart from cancelled orders */
export function transactionTotals(orders: readonly SummaryOrder[]) {
     const sales = orders.filter(isSale)
     const cancelled = orders.filter((o) => o.status === 'cancelled')
     return {
          sales: sales.length,
          gross: sumOf(sales, (o) => o.subtotal),
          serviceCharge: sumOf(sales, (o) => o.serviceCharge),
          vat: sumOf(sales, (o) => o.vat),
          total: sumOf(sales, (o) => o.total),
          cancelled: cancelled.length,
          cancelledValue: sumOf(cancelled, (o) => o.total),
     }
}
export type TransactionTotals = ReturnType<typeof transactionTotals>

/**
 * The transactions for this query, newest first: the page's rows, how many each tab has (with
 * the other filters), the choices for the shift and staff filters, and the totals of everything
 * the filter shows (all pages).
 */
export function filterTransactions(orders: readonly SummaryOrder[], query: TransactionsQuery) {
     const needle = query.q.toLowerCase()
     const filtered = orders.filter(
          (o) =>
               (!query.shift || shiftToken(o.shift) === query.shift) &&
               inTimeWindow(minuteOfDay(o.placedAt), query.fromTime, query.toTime) &&
               (!query.staff || (o.servedBy ?? NOBODY) === query.staff) &&
               (!needle ||
                    [o.number, o.table, o.servedBy ?? ''].some((v) =>
                         v.toLowerCase().includes(needle),
                    )),
     )
     const counts: Record<TransactionTab, number> = {
          all: filtered.length,
          sales: filtered.filter(isSale).length,
          cancelled: filtered.filter((o) => o.status === 'cancelled').length,
     }
     const shown = filtered
          .filter((o) =>
               query.tab === 'sales'
                    ? isSale(o)
                    : query.tab === 'cancelled'
                      ? o.status === 'cancelled'
                      : true,
          )
          .sort((a, b) => b.placedAt - a.placedAt)
     const totalPages = Math.max(1, Math.ceil(shown.length / query.size))
     const page = Math.min(query.page, totalPages)
     return {
          rows: shown.slice((page - 1) * query.size, page * query.size),
          total: shown.length,
          page,
          totalPages,
          counts,
          totals: transactionTotals(shown),
          // Choices come from every order of the period, so a filter never hides its own option
          shifts: [...new Map(orders.map((o) => [shiftToken(o.shift), o.shift])).entries()]
               .sort(([, a], [, b]) => (a?.position ?? 99) - (b?.position ?? 99))
               .map(([token, shift]) => ({ token, shift })),
          staff: [...new Set(orders.map((o) => o.servedBy ?? NOBODY))].sort((a, b) =>
               a === NOBODY ? 1 : b === NOBODY ? -1 : a.localeCompare(b),
          ),
     }
}
