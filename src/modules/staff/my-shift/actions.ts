'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { getOrgContext } from '@/modules/tenancy'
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

/** Clock in by hand (now) */
export async function clockInAction(): Promise<StaffResult> {
     const ctx = await me()
     if (!ctx) return { ok: false, error: 'signedOut' }
     const { payload, organization, outlet, member } = ctx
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
