/**
 * A staff member's own sales for one shift, pure (Module 12 spec §5): the orders they SERVED while
 * the shift was open (the served step in the order's activity carries their id), the orders they
 * cancelled, and every order step they did. Then the end-of-shift report = time + sales.
 */
import type { OrderStatus } from '@/modules/ordering/rules'

import { asMoneyTaken, type MoneyTaken } from './money-taken'

import {
     breakMs,
     earlyMinutes,
     lateMinutes,
     minutesOf,
     type TimeRecord,
     type Window,
     workedMs,
} from './shift-time'

export type ActivityOrder = {
     id: number
     number: string
     table: string
     status: OrderStatus
     subtotal: number
     serviceCharge: number
     vat: number
     total: number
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
     return {
          /** Newest first, with when they served it */
          rows: served,
          served: served.length,
          net: sum(servedOrders, (o) => o.subtotal),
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
     }
}
export type ShiftSales = ReturnType<typeof shiftSales>

/** The end-of-shift report: saved on the shift when it closes (`staff-shifts.report`) */
export type ShiftReport = {
     workedMinutes: number
     breakMinutes: number
     breaks: number
     lateMinutes: number
     earlyMinutes: number
     /** The money they took (payments less refunds); absent in reports saved before 2026-12-04 */
     money?: MoneyTaken
} & Omit<ShiftSales, 'rows'>

export function shiftReport(
     record: TimeRecord,
     sales: ShiftSales,
     now: number,
     money?: MoneyTaken,
): ShiftReport {
     const { rows: _rows, ...numbers } = sales
     return {
          ...(money ? { money } : {}),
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
     const { money: _money, ...report } = r as ShiftReport
     const money = asMoneyTaken(r.money)
     return money ? { ...report, money } : report
}
