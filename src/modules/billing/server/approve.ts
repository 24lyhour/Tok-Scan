import 'server-only'

import { type Permission, permissionsOf } from '@/modules/core'
import { findApprover } from '@/modules/staff'
import type { OrgContext } from '@/modules/tenancy'

import { needsPin } from '../logic/approval'
import type { BillingErrorCode } from '../validation/errors'

type Sensitive = 'applyDiscount' | 'applyBigDiscount' | 'voidPaidOrders' | 'issueRefunds'

export type Approval =
     | {
            ok: true
            /** Who asked (the person signed in) */
            by: string
            staff: number | null
            /** Who approved ("Authorised · Sokha") */
            approvedBy: string
            approvedStaff: number | null
       }
     | { ok: false; error: BillingErrorCode }

/**
 * May this be done, and who approves it? (guide p.17: 🛡 sensitive rows need PIN re-entry)
 * - the owner, signed in with their password: yes, they approve it themselves;
 * - a staff device: a small discount needs only the signed-in person's own permission; anything
 *   sensitive needs a PIN of a staff member whose role may do it — themselves again, or a manager
 *   who comes over to the counter.
 */
export async function approve(
     ctx: Pick<OrgContext, 'payload' | 'user' | 'outlet' | 'member' | 'staffMode' | 'can'>,
     permission: Sensitive,
     pin: string,
): Promise<Approval> {
     const { payload, user, outlet, member, staffMode, can } = ctx
     const by = member?.name ?? (user.name?.trim() || user.email)
     const staff = member?.id ?? null
     if (!staffMode) {
          return can[permission]
               ? { ok: true, by, staff, approvedBy: by, approvedStaff: staff }
               : { ok: false, error: 'notAllowed' }
     }
     if (!member) return { ok: false, error: 'notAllowed' }
     if (!needsPin(permission)) {
          return can[permission]
               ? { ok: true, by, staff, approvedBy: by, approvedStaff: staff }
               : { ok: false, error: 'notAllowed' }
     }
     if (!pin) return { ok: false, error: 'pinRequired' }
     const found = await findApprover(payload, outlet.id, pin, `approve:${outlet.id}:${member.id}`)
     if (!found.ok) return { ok: false, error: found.error }
     const allowed: Permission = permission
     if (!permissionsOf(found.approver.role)[allowed]) return { ok: false, error: 'notAllowed' }
     return {
          ok: true,
          by,
          staff,
          approvedBy: found.approver.name,
          approvedStaff: found.approver.id,
     }
}
