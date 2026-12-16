import 'server-only'

import type { Payload } from 'payload'

import {
     addDays,
     ALL_DAY,
     placeInShift,
     type Shift,
     shiftsFor,
     shiftWindow,
} from '@/modules/tenancy/rules'
import type { Organization, Outlet, StaffMember, StaffShift } from '@/payload-types'
import { isTranslatedText } from '@/shared/i18n/translated-text'
import { permissionsOf } from '@/modules/core'
import { inBackground } from '@/shared/lib/background'
import { relationId } from '@/shared/lib/payload'
import { splitByShare } from '@/shared/lib/split'

import { EARLY_SIGN_IN_MINUTES, MAX_BREAKS } from '../collections/staff-shifts/constants'
import { type MoneyTaken, moneyTaken, type TakenRow } from '../logic/money-taken'
import { shiftDrawer } from '../logic/shift-drawer'
import { type ActivityOrder, type ShiftPlace, shiftReport, shiftSales } from '../logic/shift-sales'
import {
     autoClockIn,
     endOf,
     forgottenClockOut,
     hasRunOut,
     runningBreak,
     type TimeRecord,
     type Window,
} from '../logic/shift-time'
import type { StaffErrorCode } from '../validation/errors'
import { alertClockedIn, alertShiftClosed } from './shift-alert'

/**
 * Staff shifts on the server (Module 12 spec §5): open (auto or Clock in), breaks, close with the
 * end-of-shift report, and closing shifts whose time ran out. Callers check WHO may do it first;
 * these write with overrideAccess (the collection takes no writes from outside).
 */
type Branch = { organization: Organization; outlet: Outlet }

const ms = (date: string | null | undefined) => (date ? Date.parse(date) : null)

/** The shift someone works in this branch (none, or a removed one → null; "All day" → null) */
export function assignedShift(member: Pick<StaffMember, 'shiftKey'>, shifts: readonly Shift[]) {
     const shift = shifts.find((s) => s.key === member.shiftKey)
     return shift && shift.key !== ALL_DAY.key ? shift : null
}

/**
 * Their assigned shift's window around now (from 30 min before it starts until it ends), with its
 * business day — a night shift at 02:00 is the one that started the day before.
 */
export function plannedNow(
     member: Pick<StaffMember, 'shiftKey'>,
     shifts: readonly Shift[],
     now: number,
): { shift: Shift; window: Window; businessDay: string } | null {
     const shift = assignedShift(member, shifts)
     if (!shift) return null
     const today = placeInShift(now, shifts).businessDay
     for (const day of [addDays(today, -1), today, addDays(today, 1)]) {
          const window = shiftWindow(day, shift, shifts)
          if (now >= window.from - EARLY_SIGN_IN_MINUTES * 60_000 && now < window.to) {
               return { shift, window, businessDay: day }
          }
     }
     return null
}

export function recordOf(doc: StaffShift): TimeRecord {
     const from = ms(doc.planned?.from)
     const to = ms(doc.planned?.to)
     return {
          mode: doc.mode,
          clockIn: Date.parse(doc.clockIn),
          clockOut: ms(doc.clockOut),
          planned: from !== null && to !== null ? { from, to } : null,
          breaks: (doc.breaks ?? []).map((b) => ({ start: Date.parse(b.start), end: ms(b.end) })),
     }
}

const breaksData = (record: TimeRecord) =>
     record.breaks.map((b) => ({
          start: new Date(b.start).toISOString(),
          end: b.end === null ? null : new Date(b.end).toISOString(),
     }))

/** Their sales in a window: the orders whose activity names them (Module 12 spec §5) */
export async function salesIn(payload: Payload, outletId: number, staffId: number, window: Window) {
     const { docs } = await payload.find({
          collection: 'orders',
          where: {
               outlet: { equals: outletId },
               'activity.staff': { equals: staffId },
               updatedAt: { greater_than_equal: new Date(window.from).toISOString() },
          },
          pagination: false,
          depth: 0,
          overrideAccess: true,
     })
     const tableIds = [...new Set(docs.flatMap((o) => relationId(o.table) ?? []))]
     const tables = tableIds.length
          ? await payload.find({
                 collection: 'tables',
                 where: { id: { in: tableIds } },
                 select: { label: true },
                 pagination: false,
                 depth: 0,
                 overrideAccess: true,
            })
          : { docs: [] }
     const labelOf = new Map(tables.docs.map((t) => [t.id, t.label]))
     const billOf = await billSharesOf(payload, docs)
     const orders: ActivityOrder[] = docs.map((o) => ({
          id: o.id,
          number: o.number,
          table: labelOf.get(relationId(o.table) ?? 0) ?? '',
          status: o.status,
          subtotal: o.subtotal,
          serviceCharge: o.serviceCharge,
          vat: o.vat,
          total: o.total,
          ...billOf.get(o.id),
          items: (o.items ?? []).map((item, index) => {
               const name = isTranslatedText(item.name) ? item.name : null
               const product = relationId(item.product)
               return {
                    key: product ? `p${product}` : name ? `n${name.en}` : `l${o.id}-${index}`,
                    name,
                    quantity: item.quantity,
                    revenue: item.lineTotal,
               }
          }),
          activity: (o.activity ?? []).map((a) => ({
               at: Date.parse(a.at),
               status: a.status,
               staff: relationId(a.staff) ?? null,
          })),
     }))
     return shiftSales(orders, staffId, window)
}

/**
 * A discounted bill's discount, service charge and VAT shared over its orders by their subtotals
 * (as the Sales summary does): what each of these orders was really charged. Orders on bills
 * without a discount keep their own amounts.
 */
async function billSharesOf(
     payload: Payload,
     orders: readonly { id: number; subtotal: number }[],
): Promise<Map<number, Pick<ActivityOrder, 'discount' | 'serviceCharge' | 'vat' | 'total'>>> {
     const shares = new Map<
          number,
          Pick<ActivityOrder, 'discount' | 'serviceCharge' | 'vat' | 'total'>
     >()
     if (!orders.length) return shares
     const read = { pagination: false, depth: 0, overrideAccess: true } as const
     const { docs: bills } = await payload.find({
          collection: 'invoices',
          where: {
               orders: { in: orders.map((o) => o.id) },
               discount: { greater_than: 0 },
               status: { in: ['paid', 'partial', 'refunded'] },
          },
          select: { orders: true, discount: true, serviceCharge: true, vat: true },
          ...read,
     })
     if (!bills.length) return shares
     const subtotalOf = new Map(orders.map((o) => [o.id, o.subtotal]))
     // A bill's orders served by someone else still weigh in its split
     const missing = [
          ...new Set(bills.flatMap((b) => (b.orders ?? []).flatMap((o) => relationId(o) ?? []))),
     ].filter((id) => !subtotalOf.has(id))
     if (missing.length) {
          const { docs } = await payload.find({
               collection: 'orders',
               where: { id: { in: missing } },
               select: { subtotal: true },
               ...read,
          })
          for (const d of docs) subtotalOf.set(d.id, d.subtotal)
     }
     for (const bill of bills) {
          const ids = (bill.orders ?? []).flatMap((o) => relationId(o) ?? []).sort((a, b) => a - b)
          const weights = ids.map((id) => subtotalOf.get(id) ?? 0)
          const discount = splitByShare(bill.discount, weights)
          const service = splitByShare(bill.serviceCharge, weights)
          const vat = splitByShare(bill.vat, weights)
          ids.forEach((id, i) => {
               const subtotal = subtotalOf.get(id) ?? 0
               shares.set(id, {
                    discount: discount[i]!,
                    serviceCharge: service[i]!,
                    vat: vat[i]!,
                    total:
                         Math.round((subtotal - discount[i]! + service[i]! + vat[i]!) * 100) / 100,
               })
          })
     }
     return shares
}

/**
 * The cash drawer they closed during the shift (decided 2026-12-15): the last one, as counted —
 * none when they closed no drawer.
 */
async function drawerClosedIn(payload: Payload, outletId: number, staffId: number, window: Window) {
     const { docs } = await payload.find({
          collection: 'cash-drawers',
          where: {
               outlet: { equals: outletId },
               closedStaff: { equals: staffId },
               status: { equals: 'closed' },
               closedAt: {
                    greater_than_equal: new Date(window.from).toISOString(),
                    less_than_equal: new Date(window.to).toISOString(),
               },
          },
          sort: '-closedAt',
          limit: 1,
          depth: 0,
          overrideAccess: true,
     })
     return docs[0] ? shiftDrawer(docs[0]) : null
}

/** Who and where, kept in the report as they were at closing (null: one is gone) */
async function placeOf(
     payload: Payload,
     doc: StaffShift,
     outletId: number,
     staffId: number,
): Promise<{ place: ShiftPlace; organization: Organization; staffName: string } | null> {
     const one = async <T>(read: Promise<{ docs: T[] }>) => (await read).docs[0] ?? null
     const read = { limit: 1, depth: 0, overrideAccess: true } as const
     const [organization, outlet, member] = await Promise.all([
          one(
               payload.find({
                    collection: 'organizations',
                    where: { id: { equals: relationId(doc.tenant) ?? 0 } },
                    ...read,
               }),
          ),
          one(
               payload.find({
                    collection: 'outlets',
                    where: { id: { equals: outletId } },
                    select: { name: true },
                    ...read,
               }),
          ),
          one(
               payload.find({
                    collection: 'staff-members',
                    where: { id: { equals: staffId } },
                    select: { name: true, role: true },
                    ...read,
               }),
          ),
     ])
     if (!organization || !outlet || !member) return null
     return {
          place: { role: member.role ?? null, restaurant: organization.name, outlet: outlet.name },
          organization,
          staffName: member.name,
     }
}

/**
 * The money they took in a window (decided 2026-12-04): the payments they confirmed at this branch
 * (cash, KHQR, card, other — each split part on its own) and the refunds they gave back — the
 * totals, and each one (newest first) with its invoice and where (table, Takeaway, Dine-in)
 */
export async function takenIn(
     payload: Payload,
     outletId: number,
     staffId: number,
     window: Window,
): Promise<{ money: MoneyTaken; rows: TakenRow[] }> {
     const at = {
          greater_than_equal: new Date(window.from).toISOString(),
          less_than_equal: new Date(window.to).toISOString(),
     }
     const read = { pagination: false, depth: 0, overrideAccess: true } as const
     const select = { number: true, invoice: true, method: true, amount: true, at: true } as const
     const [payments, refunds] = await Promise.all([
          payload.find({
               collection: 'payments',
               where: {
                    outlet: { equals: outletId },
                    staff: { equals: staffId },
                    status: { equals: 'paid' },
                    at,
               },
               select,
               ...read,
          }),
          payload.find({
               collection: 'refunds',
               where: { outlet: { equals: outletId }, staff: { equals: staffId }, at },
               select,
               ...read,
          }),
     ])
     const money = moneyTaken(
          payments.docs.map((p) => ({
               invoice: relationId(p.invoice) ?? 0,
               method: p.method,
               amount: p.amount,
          })),
          refunds.docs.map((r) => ({ method: r.method, amount: r.amount })),
     )

     // Each one's invoice: its number, table, and (no table) whether the guest ate here
     const invoiceIds = [
          ...new Set(
               [...payments.docs, ...refunds.docs].flatMap((d) => relationId(d.invoice) ?? []),
          ),
     ]
     const invoices = invoiceIds.length
          ? (
                 await payload.find({
                      collection: 'invoices',
                      where: { id: { in: invoiceIds } },
                      select: { number: true, table: true, orders: true },
                      ...read,
                 })
            ).docs
          : []
     const tableIds = [...new Set(invoices.flatMap((i) => relationId(i.table) ?? []))]
     const orderIds = invoices.flatMap((i) => (i.table ? [] : (relationId(i.orders?.[0]) ?? [])))
     const [tables, orders] = await Promise.all([
          tableIds.length
               ? payload.find({
                      collection: 'tables',
                      where: { id: { in: tableIds } },
                      select: { label: true },
                      ...read,
                 })
               : { docs: [] },
          orderIds.length
               ? payload.find({
                      collection: 'orders',
                      where: { id: { in: orderIds } },
                      select: { type: true },
                      ...read,
                 })
               : { docs: [] },
     ])
     const labelOf = new Map(tables.docs.map((t) => [t.id, t.label]))
     const typeOf = new Map(orders.docs.map((o) => [o.id, o.type]))
     const invoiceOf = new Map(
          invoices.map((i) => [
               i.id,
               {
                    number: i.number,
                    table: labelOf.get(relationId(i.table) ?? 0) ?? '',
                    eatIn: !i.table && typeOf.get(relationId(i.orders?.[0]) ?? 0) === 'dine_in',
               },
          ]),
     )
     const row = (
          kind: TakenRow['kind'],
          d: (typeof payments.docs)[number] | (typeof refunds.docs)[number],
     ): TakenRow => {
          const invoice = invoiceOf.get(relationId(d.invoice) ?? 0)
          return {
               key: `${kind}-${d.id}`,
               kind,
               at: Date.parse(d.at),
               number: d.number,
               invoice: invoice?.number ?? '',
               table: invoice?.table ?? '',
               eatIn: invoice?.eatIn ?? false,
               method: d.method,
               amount: kind === 'refund' ? -d.amount : d.amount,
          }
     }
     const rows = [
          ...payments.docs.map((p) => row('payment', p)),
          ...refunds.docs.map((r) => row('refund', r)),
     ].sort((a, b) => b.at - a.at)
     return { money, rows }
}

/** The money they took in a window: the totals only */
export async function moneyIn(payload: Payload, outletId: number, staffId: number, window: Window) {
     return (await takenIn(payload, outletId, staffId, window)).money
}

/** Close a shift: clock out (auto: its end at the latest), end a running break, save the report */
export async function closeShift(
     payload: Payload,
     doc: StaffShift,
     closedBy: 'staff' | 'owner' | 'auto',
     now: number,
): Promise<StaffShift> {
     const record = recordOf(doc)
     // Forgotten (a manual shift that ran out, the server closes it): clocked out at its planned
     // end, not now — an older duplicate closed by the server is not "forgotten"
     const forgotten = closedBy === 'auto' && record.mode === 'manual' && hasRunOut(record, now)
     const clockOut = forgotten ? Math.min(now, forgottenClockOut(record)) : endOf(record, now)
     const closed: TimeRecord = {
          ...record,
          clockOut,
          breaks: record.breaks.map((b) => (b.end === null ? { ...b, end: clockOut } : b)),
     }
     const outletId = relationId(doc.outlet) ?? 0
     const staffId = relationId(doc.staff) ?? 0
     // A forgotten shift's report still counts what they did until now
     const window = { from: record.clockIn, to: forgotten ? now : clockOut }
     const [sales, money, drawer, who] = await Promise.all([
          salesIn(payload, outletId, staffId, window),
          moneyIn(payload, outletId, staffId, window),
          drawerClosedIn(payload, outletId, staffId, window),
          placeOf(payload, doc, outletId, staffId),
     ])
     const report = shiftReport(closed, sales, now, money, { drawer, place: who?.place })
     // Only while still open: two devices settling at once close it (and tell Telegram) once
     const { docs: updated } = await payload.update({
          collection: 'staff-shifts',
          where: { id: { equals: doc.id }, status: { equals: 'open' } },
          data: {
               clockOut: new Date(clockOut).toISOString(),
               breaks: breaksData(closed),
               status: 'closed',
               closedAt: new Date(now).toISOString(),
               closedBy,
               report,
          },
          depth: 0,
          overrideAccess: true,
     })
     const saved = updated[0]
     if (!saved) return doc
     // The restaurant's Telegram group hears of it (never waited for)
     if (who) {
          inBackground(() =>
               alertShiftClosed(payload, who.organization, {
                    staffId,
                    outletId,
                    forgotten,
                    staffName: who.staffName,
                    shiftName: doc.shift?.name ?? '',
                    clockIn: record.clockIn,
                    clockOut,
                    report,
               }),
          )
     }
     return saved
}

/** Their open shift, after closing it if its time ran out (then null) */
export async function openShiftOf(
     payload: Payload,
     staffId: number,
     now: number,
): Promise<StaffShift | null> {
     const { docs } = await payload.find({
          collection: 'staff-shifts',
          where: { staff: { equals: staffId }, status: { equals: 'open' } },
          sort: '-clockIn',
          pagination: false,
          depth: 0,
          overrideAccess: true,
     })
     let open: StaffShift | null = null
     for (const doc of docs) {
          // Only one may stay open: the newest; older ones (and any that ran out) are closed
          if (!open && !(await ranOut(payload, doc, now))) open = doc
          else await closeShift(payload, doc, 'auto', now)
     }
     return open
}

/**
 * Has this open shift run out? A manual one an hour past its planned end is forgotten — unless
 * they are still working (took a payment or served an order since the planned end: overtime);
 * then only the 16 h rule closes it.
 */
async function ranOut(payload: Payload, doc: StaffShift, now: number) {
     const record = recordOf(doc)
     if (!hasRunOut(record, now)) return false
     if (record.mode !== 'manual' || !record.planned) return true
     if (hasRunOut({ ...record, planned: null }, now)) return true
     const outletId = relationId(doc.outlet) ?? 0
     const staffId = relationId(doc.staff) ?? 0
     const since = { from: record.planned.to, to: now }
     const [{ rows }, { totalDocs }] = await Promise.all([
          takenIn(payload, outletId, staffId, since),
          payload.count({
               collection: 'orders',
               where: {
                    outlet: { equals: outletId },
                    'activity.staff': { equals: staffId },
                    updatedAt: { greater_than_equal: new Date(since.from).toISOString() },
               },
               overrideAccess: true,
          }),
     ])
     return rows.length === 0 && totalDocs === 0
}

/** Close every open shift of a branch whose time ran out (pages call it before they read) */
export async function settleBranch(payload: Payload, outletId: number, now: number) {
     const { docs } = await payload.find({
          collection: 'staff-shifts',
          where: { outlet: { equals: outletId }, status: { equals: 'open' } },
          pagination: false,
          depth: 0,
          overrideAccess: true,
     })
     for (const doc of docs) {
          if (await ranOut(payload, doc, now)) await closeShift(payload, doc, 'auto', now)
     }
}

/** settleBranch for pages: a failure is logged, never stops the page (sign-in must keep working) */
export async function settleBranchSafely(payload: Payload, outletId: number, now: number) {
     try {
          await settleBranch(payload, outletId, now)
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Staff: settling forgotten shifts failed' })
     }
}

async function openShift(
     payload: Payload,
     { organization, outlet }: Branch,
     member: StaffMember,
     mode: 'auto' | 'manual',
     clockIn: number,
     now: number,
) {
     const shifts = shiftsFor(organization, outlet)
     const plan = plannedNow(member, shifts, now)
     const moment = placeInShift(clockIn, shifts)
     const doc = await payload.create({
          collection: 'staff-shifts',
          data: {
               tenant: organization.id,
               staff: member.id,
               outlet: outlet.id,
               businessDay: plan?.businessDay ?? moment.businessDay,
               shift: plan
                    ? { key: plan.shift.key, name: plan.shift.name }
                    : { key: moment.shift?.key ?? 'outside', name: moment.shift?.name ?? '' },
               mode,
               planned: plan
                    ? {
                           from: new Date(plan.window.from).toISOString(),
                           to: new Date(plan.window.to).toISOString(),
                      }
                    : {},
               clockIn: new Date(clockIn).toISOString(),
               status: 'open',
          },
          depth: 0,
          overrideAccess: true,
     })
     // The restaurant's Telegram group hears of it (never waited for)
     inBackground(() =>
          alertClockedIn(payload, organization, {
               member,
               outletId: outlet.id,
               outletName: outlet.name,
               shiftName: doc.shift?.name ?? '',
               record: recordOf(doc),
          }),
     )
     return doc
}

/**
 * Auto (Module 12 spec §5): signing in from 30 min before their shift until its end opens it, with
 * the clock-in at the shift's start. Nothing when Auto is off, no shift is set, or one is open.
 */
export async function openAutoShift(
     payload: Payload,
     branch: Branch,
     member: StaffMember,
     now: number,
) {
     if (member.autoClock === false) return null
     // Staff who take cash clock in themselves, opening their drawer with it (decided 2026-12-15)
     if (permissionsOf(member.role ?? null).processPayments) return null
     const open = await openShiftOf(payload, member.id, now)
     if (open) return open
     const plan = plannedNow(member, shiftsFor(branch.organization, branch.outlet), now)
     const clockIn = plan && autoClockIn(plan.window, now)
     if (clockIn === null || clockIn === undefined) return null
     // Already closed this shift today (closed early): don't open it again by itself
     const { totalDocs } = await payload.count({
          collection: 'staff-shifts',
          where: {
               staff: { equals: member.id },
               'planned.from': { equals: new Date(plan!.window.from).toISOString() },
          },
          overrideAccess: true,
     })
     if (totalDocs > 0) return null
     return openShift(payload, branch, member, 'auto', clockIn, now)
}

/** Clock in by hand (Auto off, or no shift set, or after closing early) */
export async function clockIn(
     payload: Payload,
     branch: Branch,
     member: StaffMember,
     now: number,
): Promise<StaffErrorCode | null> {
     if (await openShiftOf(payload, member.id, now)) return 'alreadyOnShift'
     await openShift(payload, branch, member, 'manual', now, now)
     return null
}

/** Start or end a break on their open shift */
export async function setBreak(
     payload: Payload,
     staffId: number,
     on: boolean,
     now: number,
): Promise<StaffErrorCode | null> {
     const open = await openShiftOf(payload, staffId, now)
     if (!open) return 'notOnShift'
     const record = recordOf(open)
     const running = runningBreak(record)
     if (on && running) return 'onBreak'
     if (!on && !running) return 'notOnBreak'
     if (on && record.breaks.length >= MAX_BREAKS) return 'tooManyBreaks'
     const breaks = on
          ? [...record.breaks, { start: now, end: null }]
          : record.breaks.map((b) => (b === running ? { ...b, end: now } : b))
     await payload.update({
          collection: 'staff-shifts',
          id: open.id,
          data: { breaks: breaksData({ ...record, breaks }) },
          depth: 0,
          overrideAccess: true,
     })
     return null
}
