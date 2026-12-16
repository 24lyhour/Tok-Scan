'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { getTranslations } from '@/i18n/server'
import { getOrgContext } from '@/modules/tenancy'
import { drawerCurrenciesOf } from '@/modules/tenancy/rules'
import { APP_ROUTES } from '@/shared/config/app-routes'

import { relationId } from '@/shared/lib/payload'
import { alertTarget } from '@/shared/lib/telegram'

import type { TakenRow } from '../logic/money-taken'
import { clockIn, closeShift, openShiftOf, setBreak, takenIn } from '../server/shifts'
import type { StaffErrorCode, StaffResult } from '../validation/errors'

/** The staff member signed in on this device (My shift is theirs only) */
async function me() {
     const ctx = await getOrgContext()
     return ctx.staffMode && ctx.member ? { ...ctx, member: ctx.member } : null
}

const done = (error: StaffErrorCode | null): StaffResult => {
     if (error) return { ok: false, error }
     revalidatePath(APP_ROUTES.myShift)
     return { ok: true }
}

/** Their own cash drawer at this branch is open */
async function ownDrawerOpen({
     payload,
     organization,
     outlet,
     member,
}: NonNullable<Awaited<ReturnType<typeof me>>>) {
     const { totalDocs } = await payload.count({
          collection: 'cash-drawers',
          where: {
               tenant: { equals: organization.id },
               outlet: { equals: outlet.id },
               status: { equals: 'open' },
               openedStaff: { equals: member.id },
          },
          overrideAccess: true,
     })
     return totalDocs > 0
}

const cash = (max: number) => z.number().min(0).max(max)
/**
 * The cash drawer opened with the shift (decided 2026-12-15): from the cash the last shift left
 * (counted, plus added on top), or a new one with a starting cash. `usd` / `khr` null: left empty —
 * refused for a currency the branch's drawer counts (decided 2026-12-16: typed, even 0)
 */
const drawerStartSchema = z
     .object({
          start: z.enum(['handover', 'carry', 'new']),
          fromDrawerId: z.number().int().positive().nullable(),
          usd: cash(100_000)
               .refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6)
               .nullable(),
          khr: cash(1_000_000_000).int().nullable(),
          addUsd: cash(100_000).refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6),
          addKhr: cash(1_000_000_000).int(),
          /** A handover whose count differs from what the drawer should hold: why */
          note: z.string().trim().max(200).default(''),
     })
     .refine((d) => d.start === 'new' || d.fromDrawerId !== null)
export type DrawerStart = z.input<typeof drawerStartSchema>

/**
 * Clock in by hand (now). Staff who take cash open their cash drawer with it (decided 2026-12-15)
 * — `drawer` says how — unless theirs is already open.
 */
export async function clockInAction(drawer?: DrawerStart): Promise<StaffResult> {
     const ctx = await me()
     if (!ctx) return { ok: false, error: 'signedOut' }
     const { payload, organization, outlet, member } = ctx
     if (ctx.can.processPayments && !(await ownDrawerOpen(ctx))) {
          const parsed = drawerStartSchema.safeParse(drawer)
          if (!parsed.success) return { ok: false, error: 'amountInvalid' }
          const on = drawerCurrenciesOf(outlet)
          if ((on.usd && parsed.data.usd === null) || (on.khr && parsed.data.khr === null))
               return { ok: false, error: 'amountRequired' }
          const d = { ...parsed.data, usd: parsed.data.usd ?? 0, khr: parsed.data.khr ?? 0 }
          try {
               // billing imports staff: loaded here, so the two never import each other
               const billing = await import('@/modules/billing')
               const { m } = await getTranslations('billing')
               const added = { usd: d.addUsd, khr: d.addKhr, reason: m.drawer.addedReason }
               // Someone's drawer left open: counted, closed with that count, theirs goes on with it
               if (d.start === 'handover' && d.fromDrawerId) {
                    const taken = await billing.continueDrawer(
                         ctx,
                         d.fromDrawerId,
                         { countedUsd: d.usd, countedKhr: d.khr, note: d.note },
                         added,
                    )
                    if (!taken.ok && taken.error !== 'drawerOpen') {
                         const error =
                              taken.error === 'noteRequired'
                                   ? 'noteRequired'
                                   : taken.error === 'drawerClosed'
                                     ? 'carryTaken'
                                     : 'generic'
                         return { ok: false, error }
                    }
               }
               const opened =
                    d.start === 'handover'
                         ? ({ ok: true } as const)
                         : d.start === 'carry' && d.fromDrawerId !== null
                           ? await billing.openFromLastShift(
                                  ctx,
                                  d.fromDrawerId,
                                  { usd: d.usd, khr: d.khr },
                                  added,
                             )
                           : await billing.openDrawer(ctx, { float: d.usd, floatKhr: d.khr })
               if (!opened.ok && opened.error !== 'drawerOpen') {
                    return {
                         ok: false,
                         error: opened.error === 'carryTaken' ? 'carryTaken' : 'generic',
                    }
               }
          } catch (error) {
               payload.logger.error({
                    err: error,
                    msg: 'Staff: opening the drawer at clock in failed',
               })
               return { ok: false, error: 'generic' }
          }
     }
     try {
          const doc = await payload.findByID({
               collection: 'staff-members',
               id: member.id,
               depth: 0,
               overrideAccess: true,
          })
          return done(await clockIn(payload, { organization, outlet }, doc, Date.now()))
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Staff: clock in failed' })
          return { ok: false, error: 'generic' }
     }
}

/** Start (true) or end (false) a break */
export async function breakAction(rawOn: unknown): Promise<StaffResult> {
     const ctx = await me()
     const on = z.boolean().safeParse(rawOn)
     if (!ctx) return { ok: false, error: 'signedOut' }
     if (!on.success) return { ok: false, error: 'generic' }
     try {
          return done(await setBreak(ctx.payload, ctx.member.id, on.data, Date.now()))
     } catch (error) {
          ctx.payload.logger.error({ err: error, msg: 'Staff: break failed' })
          return { ok: false, error: 'generic' }
     }
}

/**
 * "Send today's sales to Telegram" (My shift): this branch's business day so far — the same
 * message as the owner's "Send today's summary now", signed with the staff member's name. Staff
 * who take payments only (cashier, manager, admin).
 */
export async function sendTodaysSalesAction(): Promise<StaffResult> {
     const ctx = await me()
     if (!ctx) return { ok: false, error: 'signedOut' }
     const { payload, organization, outlet, member, can } = ctx
     if (!can.processPayments) return { ok: false, error: 'generic' }
     if (!alertTarget(organization.telegram, 'daily')) return { ok: false, error: 'summaryNoGroup' }
     try {
          // reports imports staff: loaded here, not at the top, so the two never import each other
          const { sendSummaryNow } = await import('@/modules/reports')
          const sent = await sendSummaryNow(payload, organization, outlet, member.name)
          if (sent.ok) return { ok: true }
          return { ok: false, error: sent.error === 'noBot' ? 'summaryNoGroup' : 'summaryFailed' }
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Staff: daily summary not sent' })
          return { ok: false, error: 'summaryFailed' }
     }
}

/** Close my shift (Clock out): the end-of-shift report is saved */
export async function closeMyShiftAction(): Promise<StaffResult> {
     const ctx = await me()
     if (!ctx) return { ok: false, error: 'signedOut' }
     const now = Date.now()
     try {
          const open = await openShiftOf(ctx.payload, ctx.member.id, now)
          if (!open) return { ok: false, error: 'notOnShift' }
          // Their cash drawer is counted and closed first (decided 2026-12-15)
          if (ctx.can.processPayments && (await ownDrawerOpen(ctx))) {
               return { ok: false, error: 'drawerStillOpen' }
          }
          await closeShift(ctx.payload, open, 'staff', now)
     } catch (error) {
          ctx.payload.logger.error({ err: error, msg: 'Staff: closing a shift failed' })
          return { ok: false, error: 'generic' }
     }
     return done(null)
}

/**
 * One shift's transactions (each payment and refund the person took in it) for its end-of-shift
 * report — "View report" in Sales Reports. The owner and managers (who see sales reports), for any
 * shift of the restaurant; a staff member, for their own.
 */
export async function shiftTransactionsAction(shiftId: number): Promise<TakenRow[] | null> {
     const id = z.number().int().positive().safeParse(shiftId)
     if (!id.success) return null
     const ctx = await getOrgContext()
     const { payload, organization, member, can } = ctx
     const doc = await payload
          .findByID({ collection: 'staff-shifts', id: id.data, depth: 0, overrideAccess: true })
          .catch(() => null)
     if (!doc || relationId(doc.tenant) !== organization.id) return null
     const staffId = relationId(doc.staff) ?? 0
     if (!can.viewReports && member?.id !== staffId) return null
     const from = Date.parse(doc.clockIn)
     const to = doc.clockOut ? Date.parse(doc.clockOut) : Date.now()
     const { rows } = await takenIn(payload, relationId(doc.outlet) ?? 0, staffId, { from, to })
     return rows
}
