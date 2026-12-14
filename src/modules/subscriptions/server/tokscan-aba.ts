import 'server-only'

import type { Payload } from 'payload'

import { type AbaAccount } from '@/modules/payment-methods'
import { decryptSecret } from '@/modules/payment-methods/payload'

import { offeredPlanMethods, type PlanMethods } from '../logic/pay-methods'

/**
 * tok-scan's OWN ABA PayWay account — the one restaurants pay their plan into. Separate from every
 * restaurant's ABA account (theirs take their guests' bills, in Settings → Payments). It is set by
 * tok-scan staff in the console (Payment gateways) and saved in ONE record (the `tokscan-billing`
 * global), the API key encrypted. Local testing: ABA_FAKE=1 answers every ABA call with a fake
 * bank (no money, "Simulate payment") — the account still has to be saved and switched on.
 */
export async function loadTokscanBilling(payload: Payload) {
     return payload.findGlobal({ slug: 'tokscan-billing', depth: 0, overrideAccess: true })
}

/**
 * The account to charge, or null. `any`: also when switched off — to check or close a payment
 * already started (an open QR must still be checked after the switch goes off).
 */
export async function tokscanAbaAccount(
     payload: Payload,
     { any = false }: { any?: boolean } = {},
): Promise<AbaAccount | null> {
     return accountOf(payload, await loadTokscanBilling(payload), any)
}

function accountOf(
     payload: Payload,
     billing: Awaited<ReturnType<typeof loadTokscanBilling>>,
     any: boolean,
): AbaAccount | null {
     if (!any && !billing.abaActive) return null
     const merchantId = billing.abaMerchantId?.trim()
     const apiKey = billing.abaApiKey ? decryptSecret(billing.abaApiKey) : null
     if (!merchantId || !apiKey) return null
     return { merchantId, apiKey, sandbox: billing.abaSandbox ?? true, logger: payload.logger }
}

/**
 * The ways owners can pay their plan online right now: the account ready (keys, switched on) and
 * each way switched on in the console (Payment methods). All off: bank transfer only.
 */
export async function tokscanPlanMethods(payload: Payload): Promise<PlanMethods> {
     const billing = await loadTokscanBilling(payload)
     return offeredPlanMethods(accountOf(payload, billing, false) !== null, billing)
}

/** How to pay by bank transfer (bank, account, name), or null: contact the tok-scan team */
export const tokscanBankTransfer = async (payload: Payload) =>
     (await loadTokscanBilling(payload)).bankTransfer?.trim() || null
