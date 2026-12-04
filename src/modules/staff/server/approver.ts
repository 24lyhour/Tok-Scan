import 'server-only'

import type { Payload } from 'payload'

import type { StaffRole } from '@/modules/core'

import { PIN_LENGTH } from '../collections/staff-members/constants'
import { lockedFor, rightPin, wrongPin } from './attempts'
import { staffByPin } from './pin'

export type Approver = { id: number; name: string; role: StaffRole }

export type ApproverResult =
     { ok: true; approver: Approver } | { ok: false; error: 'pinWrong' | 'pinLocked' }

/**
 * Who is approving with this PIN (guide p.17 🛡 "PIN re-entry"): an active staff member of the
 * branch. Wrong PINs count against `key` (the device or person asking) — 5 wrong tries lock it for
 * 60 s, like the PIN pad. The caller checks the approver's role may do the action.
 */
export async function findApprover(
     payload: Payload,
     outletId: number,
     pin: string,
     key: string,
): Promise<ApproverResult> {
     if (lockedFor(key) > 0) return { ok: false, error: 'pinLocked' }
     const member =
          new RegExp(`^\\d{${PIN_LENGTH}}$`).test(pin) && (await staffByPin(payload, outletId, pin))
     if (!member || member.active === false) {
          return { ok: false, error: wrongPin(key) ? 'pinLocked' : 'pinWrong' }
     }
     rightPin(key)
     return { ok: true, approver: { id: member.id, name: member.name, role: member.role } }
}
