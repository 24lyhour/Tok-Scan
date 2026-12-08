import {
     GUEST_PAY_METHODS,
     type GuestPayMethod,
     isOnlinePayMethod,
     STAFF_PAY_METHODS,
     type StaffPayMethod,
} from '../collections/payment-methods/constants'

/** Which methods the owner allows on one channel (Payments (sidebar)) */
export type GuestPayments = Record<GuestPayMethod, boolean>
/** The same switches for the POS (the cashier); "Other" is always there */
export type PosPayments = GuestPayments

/** Where a method can be used (decided 2026-12-08): the guest's menu / bill, or the POS */
export const PAY_CHANNELS = ['guest', 'pos'] as const
export type PayChannel = (typeof PAY_CHANNELS)[number]
export type PaySwitches = Record<PayChannel, GuestPayments>

type Saved = Partial<Record<GuestPayMethod | 'aba', boolean | null>> | null | undefined

const switchesOf = (saved: Saved): GuestPayments =>
     Object.fromEntries(GUEST_PAY_METHODS.map((m) => [m, saved?.[m] ?? true])) as GuestPayments

/** The organization's guest switches; a missing one (an older row) counts as on */
export function guestPaymentsOf(organization: { guestPayments?: Saved }): GuestPayments {
     return switchesOf(organization.guestPayments)
}

/** The organization's POS switches; a missing one (an older row) counts as on */
export function posPaymentsOf(organization: { posPayments?: Saved }): PosPayments {
     return switchesOf(organization.posPayments)
}

const isStaffMethod = (m: GuestPayMethod): m is StaffPayMethod =>
     (STAFF_PAY_METHODS as readonly string[]).includes(m)

/**
 * One switch flipped on one channel, and what follows: a guest pays cash or card to a staff
 * member, who takes it on the POS — so Cash / Card for guests needs it on the POS (on for guests
 * turns it on there; off on the POS turns it off for guests). ABA KHQR: the guest pays ABA
 * online, the POS shows its own QR — each on its own. `empty`: not allowed — guests keep at least
 * one way to pay, the POS at least one of these (besides Other).
 */
export function switchPayment(
     current: PaySwitches,
     { channel, method, on }: { channel: PayChannel; method: GuestPayMethod; on: boolean },
): { ok: true; next: PaySwitches } | { ok: false; empty: PayChannel } {
     const next: PaySwitches = {
          guest: { ...current.guest },
          pos: { ...current.pos },
     }
     next[channel][method] = on
     if (isStaffMethod(method)) {
          if (channel === 'guest' && on) next.pos[method] = true
          if (channel === 'pos' && !on) next.guest[method] = false
     }
     const any = (s: GuestPayments) => GUEST_PAY_METHODS.some((m) => s[m])
     if (!any(next.pos)) return { ok: false, empty: 'pos' }
     if (!any(next.guest)) return { ok: false, empty: 'guest' }
     return { ok: true, next }
}

/** The cashier may take it on the POS: switched on there ("Other" always) */
export const posAllows = (pos: PosPayments, method: GuestPayMethod | 'other'): boolean =>
     method === 'other' || pos[method]

/**
 * What a guest can choose on their bill (guide S08), in the guide's order: those switched on,
 * ABA KHQR only while the restaurant's ABA PayWay is on. Nothing left (only KHQR on, and ABA
 * PayWay off since): a staff member takes it — cash or card.
 */
export function guestChoices(allowed: GuestPayments, abaOn: boolean): GuestPayMethod[] {
     const choices = GUEST_PAY_METHODS.filter((m) => allowed[m] && (abaOn || !isOnlinePayMethod(m)))
     return choices.length ? choices : [...STAFF_PAY_METHODS]
}
