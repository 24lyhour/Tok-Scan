/**
 * A staff member's own sales for one shift, pure (Module 12 spec §5): the orders they SERVED while
 * the shift was open (the served step in the order's activity carries their id), the orders they
 * cancelled, and every order step they did. Then the end-of-shift report = time + sales (+ the
 * money they took and the cash drawer they closed, decided 2026-12-15).
 */
import type { OrderStatus } from '@/modules/ordering/rules'
import type { StaffRole } from '@/modules/core'
import type { TranslatedText } from '@/shared/i18n/translated-text'

import { asMoneyTaken, type MoneyTaken } from './money-taken'
import { asShiftDrawer, type ShiftDrawer } from './shift-drawer'

import {
     breakMs,
     earlyMinutes,
     lateMinutes,
     minutesOf,
     type TimeRecord,
     type Window,
     workedMs,
} from './shift-time'

/** How many dishes the report lists (most sold first) */
export const SHIFT_TOP_ITEMS = 5

/** One order line, for the report's top items */
export type ActivityItem = {
     key: string
     name: TranslatedText | null
     quantity: number
     revenue: number
}

export type ActivityOrder = {
     id: number
     number: string
     table: string
     status: OrderStatus
     subtotal: number
     /** Its share of its bill's discount (none: 0); service charge, VAT and total are after it */
     discount?: number
     serviceCharge: number
     vat: number
     total: number
     items?: readonly ActivityItem[]
     activity: readonly { at: number; status: OrderStatus; staff: number | null }[]
}

const cents = (amount: number) => Math.round(amount * 100) / 100
const sum = (orders: readonly ActivityOrder[], value: (o: ActivityOrder) => number) =>
     cents(orders.reduce((total, o) => total + value(o), 0))

export function shiftSales(orders: readonly ActivityOrder[], staffId: number, window: Window) {
     const mine = (o: ActivityOrder, status?: OrderStatus) =>
          o.activity.find(
               (a) =>
                    a.staff === staffId &&
                    (!status || a.status === status) &&
                    a.at >= window.from &&
                    a.at <= window.to,
          )
     const served = orders
          .flatMap((o) => {
               const step = mine(o, 'served')
               return step && o.status !== 'cancelled' ? [{ order: o, at: step.at }] : []
          })
          .sort((a, b) => b.at - a.at)
     const servedOrders = served.map((s) => s.order)
     const cancelled = orders.filter((o) => o.status === 'cancelled' && mine(o, 'cancelled'))
     const gross = sum(servedOrders, (o) => o.subtotal)
     const discounted = sum(servedOrders, (o) => o.discount ?? 0)
     return {
          /** Newest first, with when they served it */
          rows: served,
          served: served.length,
          /** Before discounts */
          gross,
          /** Discounted orders: how many, and how much was taken off */
          discounts: servedOrders.filter((o) => (o.discount ?? 0) > 0).length,
          discounted,
          /** Gross less discounts (reports saved before 2026-12-15: before discounts) */
          net: cents(gross - discounted),
          serviceCharge: sum(servedOrders, (o) => o.serviceCharge),
          vat: sum(servedOrders, (o) => o.vat),
          total: sum(servedOrders, (o) => o.total),
          cancelled: cancelled.length,
          cancelledValue: sum(cancelled, (o) => o.total),
          /** Every order step they did (accept, prepare, serve, cancel, close) */
          steps: orders.reduce(
               (n, o) =>
                    n +
                    o.activity.filter(
                         (a) => a.staff === staffId && a.at >= window.from && a.at <= window.to,
                    ).length,
               0,
          ),
          topItems: topItems(servedOrders),
     }
}
export type ShiftSales = ReturnType<typeof shiftSales>

/** The dishes of these orders added up, most sold first (then most revenue), the first few */
function topItems(orders: readonly ActivityOrder[]): ActivityItem[] {
     const byKey = new Map<string, ActivityItem>()
     for (const item of orders.flatMap((o) => o.items ?? [])) {
          const seen = byKey.get(item.key)
          byKey.set(
               item.key,
               seen
                    ? {
                           ...seen,
                           quantity: seen.quantity + item.quantity,
                           revenue: cents(seen.revenue + item.revenue),
                      }
                    : { ...item, revenue: cents(item.revenue) },
          )
     }
     return [...byKey.values()]
          .sort((a, b) => b.quantity - a.quantity || b.revenue - a.revenue)
          .slice(0, SHIFT_TOP_ITEMS)
}

/** Who and where, as they were when the shift closed (the report's header, the Telegram alert) */
export type ShiftPlace = { role: StaffRole | null; restaurant: string; outlet: string }

/** The end-of-shift report: saved on the shift when it closes (`staff-shifts.report`) */
export type ShiftReport = {
     workedMinutes: number
     breakMinutes: number
     breaks: number
     lateMinutes: number
     earlyMinutes: number
     /** The money they took (payments less refunds); absent in reports saved before 2026-12-04 */
     money?: MoneyTaken
     /** The cash drawer they closed in the shift; absent when none (or saved before 2026-12-15) */
     drawer?: ShiftDrawer
     /** Absent in reports saved before 2026-12-15 */
     place?: ShiftPlace
} & Omit<ShiftSales, 'rows' | 'gross' | 'discounts' | 'discounted' | 'topItems'> &
     // Absent in reports saved before 2026-12-15
     Partial<Pick<ShiftSales, 'gross' | 'discounts' | 'discounted' | 'topItems'>>

export function shiftReport(
     record: TimeRecord,
     sales: ShiftSales,
     now: number,
     money?: MoneyTaken,
     extra: { drawer?: ShiftDrawer | null; place?: ShiftPlace } = {},
): ShiftReport {
     const { rows: _rows, ...numbers } = sales
     return {
          ...(money ? { money } : {}),
          ...(extra.drawer ? { drawer: extra.drawer } : {}),
          ...(extra.place ? { place: extra.place } : {}),
          workedMinutes: minutesOf(workedMs(record, now)),
          breakMinutes: minutesOf(breakMs(record, now)),
          breaks: record.breaks.length,
          lateMinutes: lateMinutes(record),
          earlyMinutes: earlyMinutes(record),
          ...numbers,
     }
}

/** A saved report read back from the database (json) — null when it is not one */
export function asShiftReport(value: unknown): ShiftReport | null {
     if (!value || typeof value !== 'object') return null
     const r = value as Record<string, unknown>
     const keys: (keyof ShiftReport)[] = [
          'workedMinutes',
          'breakMinutes',
          'breaks',
          'lateMinutes',
          'earlyMinutes',
          'served',
          'net',
          'serviceCharge',
          'vat',
          'total',
          'cancelled',
          'cancelledValue',
          'steps',
     ]
     if (!keys.every((k) => typeof r[k] === 'number')) return null
     const {
          money: _money,
          drawer: _drawer,
          place: _place,
          topItems: _topItems,
          ...report
     } = r as ShiftReport
     const money = asMoneyTaken(r.money)
     const drawer = asShiftDrawer(r.drawer)
     const place = asPlace(r.place)
     const topItems = Array.isArray(r.topItems)
          ? (r.topItems as unknown[]).filter(
                 (x): x is ActivityItem =>
                      !!x &&
                      typeof x === 'object' &&
                      typeof (x as ActivityItem).key === 'string' &&
                      typeof (x as ActivityItem).quantity === 'number' &&
                      typeof (x as ActivityItem).revenue === 'number',
            )
          : null
     return {
          ...report,
          ...(money ? { money } : {}),
          ...(drawer ? { drawer } : {}),
          ...(place ? { place } : {}),
          ...(topItems ? { topItems } : {}),
     }
}

function asPlace(value: unknown): ShiftPlace | null {
     if (!value || typeof value !== 'object') return null
     const p = value as Record<string, unknown>
     if (typeof p.restaurant !== 'string' || typeof p.outlet !== 'string') return null
     return {
          role: typeof p.role === 'string' ? (p.role as StaffRole) : null,
          restaurant: p.restaurant,
          outlet: p.outlet,
     }
}
