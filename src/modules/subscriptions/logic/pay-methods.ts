/**
 * The ways owners can pay their plan online (console → Payment gateways → Payment methods). ABA
 * enables each on tok-scan's merchant account separately (KHQR first; ABA PAY, cards and
 * Credentials on File on request), so tok-scan staff switch off any ABA hasn't enabled: owners never
 * meet ABA's "Service is not enable". Bank transfer is always offered. Pure — no Payload.
 */

export const PLAN_ONLINE_METHODS = ['khqr', 'abaPay', 'cards', 'autoRenew'] as const
export type PlanOnlineMethod = (typeof PLAN_ONLINE_METHODS)[number]
export type PlanMethods = Record<PlanOnlineMethod, boolean>

/** The saved switches (tokscan-billing): a missing one counts as on (the default) */
export type SavedPlanMethods = {
     offerKhqr?: boolean | null
     offerAbaPay?: boolean | null
     offerCards?: boolean | null
     offerAutoRenew?: boolean | null
}

const on = (value: boolean | null | undefined) => value !== false

/** The switches as saved — what the console shows */
export const savedPlanMethods = (saved: SavedPlanMethods): PlanMethods => ({
     khqr: on(saved.offerKhqr),
     abaPay: on(saved.offerAbaPay),
     cards: on(saved.offerCards),
     autoRenew: on(saved.offerAutoRenew),
})

/**
 * What owners are offered now: nothing online while tok-scan's ABA account isn't ready (keys,
 * switched on); auto-renew only with a card or ABA PAY to save it on.
 */
export function offeredPlanMethods(ready: boolean, saved: SavedPlanMethods): PlanMethods {
     const m = savedPlanMethods(saved)
     if (!ready) return { khqr: false, abaPay: false, cards: false, autoRenew: false }
     return { ...m, autoRenew: m.autoRenew && (m.cards || m.abaPay) }
}

/** Any online way to pay at all (else: bank transfer only) */
export const anyOnlineMethod = (m: PlanMethods) => m.khqr || m.abaPay || m.cards

/** Linking without paying: a card needs cards, an ABA account needs ABA PAY — both auto-renew */
export const linkMethodsOf = (m: PlanMethods) => ({
     linkCard: m.autoRenew && m.cards,
     linkAccount: m.autoRenew && m.abaPay,
})

/** The switch a payment needs: KHQR, ABA PAY or card (and auto-renew when saving it) */
export function methodAllows(
     m: PlanMethods,
     via: 'khqr' | 'abaPay' | 'card',
     autoRenew = false,
): boolean {
     const method = via === 'card' ? m.cards : m[via]
     return method && (!autoRenew || m.autoRenew)
}
