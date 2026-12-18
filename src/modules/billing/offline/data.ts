import 'server-only'

import type { OrderPadData } from '@/modules/ordering/rules'
import { autoPrintsKitchen, taxesFor, taxSettingsOf, usesPosTables } from '@/modules/ordering/rules'
import { posAllows, posPaymentsOf } from '@/modules/payment-methods/rules'
import type { OrgContext } from '@/modules/tenancy'
import { drawerCurrenciesOf } from '@/modules/tenancy/rules'
import type { Locale } from '@/shared/i18n/locales'

import type { DeskTable, FreeTable } from '../desk/data'
import type { CarryOver } from '../drawer/data'
import {
     OFFLINE_SNAPSHOT_VERSION,
     type OfflineCash,
     type OfflineShift,
     type OfflineSnapshot,
     type OfflineTable,
     withoutPhotos,
} from '../logic/offline-sale'
import { autoPrintsReceipt, autoSendsOffline } from '../logic/pos-settings'
import { loadVisitBills, toBillOrder } from '../server/bill'

type Ctx = Pick<
     OrgContext,
     'payload' | 'user' | 'organization' | 'outlet' | 'member' | 'staffMode' | 'can'
>

/**
 * My shift for the offline register: the staff member signed in on this device only (the owner
 * has none) — where their shift is now, and the cash the last shift left for clock in
 */
async function offlineShiftOf(ctx: Ctx, carry: CarryOver | null): Promise<OfflineShift | null> {
     const { payload, outlet, member, staffMode, can } = ctx
     if (!staffMode || !member) return null
     // staff imports billing: loaded here, so the two never import each other
     const { shiftNow } = await import('@/modules/staff')
     const now = await shiftNow(payload, member.id, Date.now())
     return {
          staffId: member.id,
          name: member.name,
          takesCash: can.processPayments,
          ...now,
          carry: carry ? { id: carry.id, by: carry.by, left: carry.left } : null,
          currencies: drawerCurrenciesOf(outlet),
     }
}

/**
 * The branch's tables for the offline register: the free ones and those seated today, each
 * seated one with what is still to pay on it (its unpaid orders and its % discount), by label
 */
async function offlineTablesOf(
     ctx: Ctx,
     seated: readonly DeskTable[],
     free: readonly FreeTable[],
     locale: Locale,
): Promise<OfflineTable[]> {
     const { payload, user, organization, outlet } = ctx
     // Today's visits at a table (the newest on each); a takeaway or an earlier day's has none
     const visits = new Map<number, DeskTable>()
     for (const v of seated) {
          if (v.takeaway || v.earlier) continue
          const known = visits.get(v.tableId)
          if (!known || known.startedAt < v.startedAt) visits.set(v.tableId, v)
     }
     const readAs = { user, overrideAccess: false } as const
     const ids = [...visits.values()].map((v) => v.sessionId)
     const sessions = ids.length
          ? (
                 await payload.find({
                      collection: 'table-sessions',
                      where: {
                           tenant: { equals: organization.id },
                           outlet: { equals: outlet.id },
                           id: { in: ids },
                      },
                      pagination: false,
                      depth: 0,
                      ...readAs,
                 })
            ).docs
          : []
     const bills = await loadVisitBills(
          payload,
          { organizationId: organization.id, outletId: outlet.id },
          sessions,
          locale,
          readAs,
     )
     const billOf = new Map(bills.map((b) => [b.session.id, b]))
     const tables: OfflineTable[] = [
          ...[...visits.values()].map((v) => {
               const bill = billOf.get(v.sessionId)
               return {
                    id: v.tableId,
                    label: v.label,
                    open: bill
                         ? {
                                sessionId: v.sessionId,
                                startedAt: v.startedAt,
                                // What is still to pay (paid first and paid: off the bill)
                                orders: bill.orders
                                     .filter(
                                          (o) =>
                                               o.status !== 'cancelled' &&
                                               o.status !== 'completed' &&
                                               !bill.paidOrders.has(o.id),
                                     )
                                     .map((o) => toBillOrder(o, locale)),
                                discount: bill.discount?.percent ?? 0,
                           }
                         : null,
               }
          }),
          ...free
               .filter((t) => !visits.has(t.tableId))
               .map((t) => ({ id: t.tableId, label: t.label, open: null })),
     ]
     return tables.sort((a, b) => a.label.localeCompare(b.label, 'en', { numeric: true }))
}

/**
 * What the POS saves on this device for selling with no internet (decided 2026-12-16): the branch,
 * the dishes staff can sell, taxes, the Riel rate, the seller's drawer, and the tables with the
 * bills open on them, and My shift. None when this person can't take orders on the POS (no order pad).
 */
export async function loadOfflineSnapshot(
     ctx: Ctx,
     data: {
          pad: OrderPadData | null
          rate: number
          /** The cashier's open drawer: the cash it should hold (null: closed) */
          drawer: OfflineCash | null
          /** The cash the last shift left (My shift's clock in goes on from it) */
          carry: CarryOver | null
          locale: Locale
          /** The POS's open visits and free tables */
          seated: readonly DeskTable[]
          free: readonly FreeTable[]
     },
): Promise<OfflineSnapshot | null> {
     const { user, organization, outlet, member } = ctx
     if (!data.pad) return null
     const taxes = taxSettingsOf(outlet.taxes)
     const tablesOn = usesPosTables(outlet)
     return {
          v: OFFLINE_SNAPSHOT_VERSION,
          savedAt: new Date().toISOString(),
          locale: data.locale,
          organization: { id: organization.id, name: organization.name },
          outlet: {
               id: outlet.id,
               name: outlet.name,
               address: outlet.address ?? null,
               phone: outlet.phone ?? null,
               vatTin: outlet.vatTin ?? null,
          },
          cashier: member?.name ?? (user.name?.trim() || user.email),
          categories: withoutPhotos(data.pad.categories),
          kitchen: data.pad.kitchen,
          tablesOn,
          tables: tablesOn ? await offlineTablesOf(ctx, data.seated, data.free, data.locale) : [],
          taxes: { takeaway: taxesFor(taxes, 'takeaway'), dine_in: taxesFor(taxes, 'dine_in') },
          rate: data.rate,
          cashOn: posAllows(posPaymentsOf(organization), 'cash'),
          currencies: drawerCurrenciesOf(outlet),
          drawer: data.drawer,
          shift: await offlineShiftOf(ctx, data.carry),
          // By themselves, with no manager's PIN (it can't be checked offline)
          can: {
               discount: ctx.can.applyDiscount,
               bigDiscount: ctx.can.applyBigDiscount,
               removeDish: ctx.can.voidPaidOrders,
          },
          autoPrint: autoPrintsReceipt(outlet),
          autoSync: autoSendsOffline(outlet),
          kitchenPaper: autoPrintsKitchen(outlet),
     }
}
