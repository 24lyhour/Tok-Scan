import 'server-only'

import config from '@payload-config'
import { getPayload } from 'payload'

import { readCredential } from '@/modules/payment-methods'

import { acceptCallbackToken } from './autopay-store'
import { settlePlanPayment } from './invoices'

/** Our tran_ids: letters and digits, at most 20 */
const TRAN_ID = /^[A-Za-z0-9]{1,20}$/

/** ABA sends JSON (or a form) */
async function readBody(request: Request): Promise<Record<string, unknown> | null> {
     try {
          const type = request.headers.get('content-type') ?? ''
          if (type.includes('application/json')) {
               const body: unknown = await request.json()
               return body && typeof body === 'object' ? (body as Record<string, unknown>) : null
          }
          return Object.fromEntries((await request.formData()).entries())
     } catch {
          return null
     }
}

/**
 * POST /payway/plan-callback: tok-scan's OWN ABA account (separate from /payway/callback, the
 * restaurants' guest payments) says
 * - a plan payment changed: only its `tran_id` is read — the invoice is found by it, then ABA is
 *   asked (signed with tok-scan's key) and the answer settles it, never this body's status;
 * - a card was saved for auto-renew (Credentials on File, `payment_credential`) — the same address
 *   is given to ABA as the COF callback. Its token is never taken at its word: see
 *   autopay-store.ts → acceptCallbackToken (a linked one is fetched from ABA instead).
 * Public. Always 200, so ABA doesn't retry forever.
 */
export async function planAbaCallback(request: Request): Promise<Response> {
     const body = await readBody(request)
     if (!body) return Response.json({ ok: true })
     const payload = await getPayload({ config })
     const credential = readCredential(body)
     if (credential) {
          try {
               const result = await acceptCallbackToken(payload, credential)
               payload.logger.info({
                    msg: 'Plan & billing: ABA card callback',
                    ctid: credential.ctid,
                    result,
               })
          } catch (error) {
               payload.logger.error({ err: error, msg: 'Plan & billing: card callback failed' })
          }
     }
     const tranId =
          typeof body.tran_id === 'string' && TRAN_ID.test(body.tran_id) ? body.tran_id : null
     if (tranId) {
          try {
               const { docs } = await payload.find({
                    collection: 'plan-invoices',
                    where: { tranId: { equals: tranId } },
                    limit: 1,
                    pagination: false,
                    depth: 0,
                    overrideAccess: true,
               })
               payload.logger.info({
                    msg: 'Plan & billing: ABA callback',
                    tranId,
                    known: Boolean(docs[0]),
               })
               if (docs[0]) await settlePlanPayment(payload, docs[0])
          } catch (error) {
               payload.logger.error({ err: error, msg: 'Plan & billing: callback failed', tranId })
          }
     }
     return Response.json({ ok: true })
}

/** GET: only says the address is live (ABA's notices come by POST) */
export function planAbaCallbackAlive(): Response {
     return Response.json({ ok: true, service: 'tok-scan plan payments callback', method: 'POST' })
}
