import 'server-only'

import type { Payload, Where } from 'payload'

import { type AbaCredential, abaTokenDetails, removeAbaCredential } from '@/modules/payment-methods'
import { decryptSecret, encryptSecret } from '@/modules/payment-methods/payload'
import type { PlanAutopay } from '@/payload-types'

import type { PlanAutopayMethod, PlanAutopayStop } from '../collections/plan-autopay/constants'
import type { SelfServePlan } from '../collections/plan-invoices/constants'
import { tokscanAbaAccount } from './tokscan-aba'

/**
 * Auto-renew's record (ABA Credentials on File, tok-scan's plan subscription only): the card a
 * restaurant saved at ABA. ABA's token is read here only — encrypted at rest, hidden from the API.
 */
const find = async (payload: Payload, where: Where, withToken = false) =>
     (
          await payload.find({
               collection: 'plan-autopay',
               where,
               limit: 1,
               pagination: false,
               depth: 0,
               overrideAccess: true,
               showHiddenFields: withToken,
          })
     ).docs[0] ?? null

/** The restaurant's auto-renew (any status), without ABA's token */
export const autopayOf = (payload: Payload, organizationId: number) =>
     find(payload, { tenant: { equals: organizationId } })

/** ABA's token in clear, or null (none, or unreadable after PAYLOAD_SECRET changed) */
export const tokenOf = (row: PlanAutopay) => (row.pwt ? decryptSecret(row.pwt) : null)

/**
 * Auto-renew waits for ABA's token — one record per restaurant (a card saved before is removed at
 * ABA and replaced):
 * - `subscription`: the owner pays a monthly plan by card with "Renew automatically" ticked
 *   (`tranId`: that first payment);
 * - `linkCard` / `linkAccount`: the owner links a card / ABA account without paying
 *   (`requestId`: the link request).
 */
export async function savingCard(
     payload: Payload,
     input: {
          organizationId: number
          ctid: string
          plan: SelfServePlan
          amount: number
     } & (
          | { method?: 'subscription'; tranId: string }
          | { method: Exclude<PlanAutopayMethod, 'subscription'>; requestId: string }
     ),
) {
     const existing = await find(payload, { customerId: { equals: input.ctid } }, true)
     if (existing) await removeAtAba(payload, existing)
     const data = {
          tenant: input.organizationId,
          customerId: input.ctid,
          pwt: null,
          status: 'pending' as const,
          stopped: null,
          method: input.method ?? ('subscription' as const),
          requestId: 'requestId' in input ? input.requestId : null,
          plan: input.plan,
          amount: input.amount,
          tranId: 'tranId' in input ? input.tranId : null,
          cardType: null,
          last4: null,
          expiresAt: null,
          failures: 0,
          lastTriedAt: null,
          lastError: null,
     }
     if (existing) {
          await payload.update({
               collection: 'plan-autopay',
               id: existing.id,
               data,
               depth: 0,
               overrideAccess: true,
          })
     } else {
          await payload.create({ collection: 'plan-autopay', data, depth: 0, overrideAccess: true })
     }
}

/** Removes the saved card at ABA (best effort: when ABA can't be reached it is still never charged) */
async function removeAtAba(payload: Payload, row: PlanAutopay) {
     const pwt = tokenOf(row)
     if (!pwt) return
     const account = await tokscanAbaAccount(payload, { any: true })
     if (!account) return
     const removed = await removeAbaCredential(account, { ctid: row.customerId, pwt })
     if (!removed) {
          payload.logger.warn({
               msg: 'Plan & billing: saved card not removed at ABA',
               ctid: row.customerId,
          })
     }
}

/**
 * Auto-renew stops: the card is removed at ABA and forgotten here. `off` (the owner, or the plan
 * changed) or `failed` (declined too often — the owner pays the open invoice).
 */
export async function stopAutopay(
     payload: Payload,
     row: PlanAutopay,
     status: 'off' | 'failed',
     stopped: PlanAutopayStop,
) {
     const withToken = row.pwt ? row : await find(payload, { id: { equals: row.id } }, true)
     if (withToken) await removeAtAba(payload, withToken)
     await payload.update({
          collection: 'plan-autopay',
          id: row.id,
          data: { status, stopped, pwt: null },
          depth: 0,
          overrideAccess: true,
     })
     payload.logger.info({
          msg: 'Plan & billing: auto-renew stopped',
          ctid: row.customerId,
          stopped,
     })
}

/**
 * ABA's COF callback: the card saved by a first payment or linked (`active`), or removed / frozen
 * at ABA. A linked one is active at once; one saved with a payment once that payment is paid.
 * Public, so never trusted further than it can do harm: a token is taken only for a restaurant
 * waiting for one (pending) — it becomes active once that first payment is paid (asked of ABA, never
 * read from this body); removal is believed only with the token tok-scan already holds.
 */
export async function saveCardToken(
     payload: Payload,
     credential: AbaCredential,
): Promise<'saved' | 'removed' | 'ignored'> {
     const row = await find(payload, { customerId: { equals: credential.ctid } }, true)
     if (!row) return 'ignored'
     if (credential.status === 'active') {
          if (row.status !== 'pending') return 'ignored'
          // Linked without paying: nothing to wait for
          const linked = row.method !== 'subscription'
          const firstPaid = linked
               ? true
               : row.tranId
                 ? (
                        await payload.count({
                             collection: 'plan-invoices',
                             where: { tranId: { equals: row.tranId }, status: { equals: 'paid' } },
                             overrideAccess: true,
                        })
                   ).totalDocs > 0
                 : false
          await payload.update({
               collection: 'plan-autopay',
               id: row.id,
               data: {
                    pwt: encryptSecret(credential.pwt),
                    cardType: credential.type,
                    last4: credential.last4,
                    expiresAt: credential.expiresAt,
                    // Paid already → renews from now on; else once the payment is confirmed
                    status: firstPaid ? 'active' : 'pending',
               },
               depth: 0,
               overrideAccess: true,
          })
          payload.logger.info({
               msg: 'Plan & billing: card saved for auto-renew',
               ctid: row.customerId,
               active: firstPaid,
          })
          return 'saved'
     }
     if (
          (credential.status === 'removed' || credential.status === 'frozen') &&
          row.status === 'active' &&
          tokenOf(row) === credential.pwt
     ) {
          await payload.update({
               collection: 'plan-autopay',
               id: row.id,
               data: { status: 'off', stopped: 'removedAtAba', pwt: null },
               depth: 0,
               overrideAccess: true,
          })
          return 'removed'
     }
     return 'ignored'
}

/**
 * A link waiting for ABA's token whose callback hasn't come (lost, or a local server ABA can't
 * reach): ABA is asked for it (Get token details, by the link's request_id). Same rules as the
 * callback — for this restaurant's ctid only.
 */
export async function fetchLinkedToken(payload: Payload, row: PlanAutopay) {
     if (row.status !== 'pending' || row.method === 'subscription' || !row.requestId) return
     const account = await tokscanAbaAccount(payload, { any: true })
     if (!account) return
     const credential = await abaTokenDetails(account, row.requestId)
     if (credential && credential.ctid === row.customerId) await saveCardToken(payload, credential)
}
