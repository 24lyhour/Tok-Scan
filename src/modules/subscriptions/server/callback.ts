import 'server-only'

import config from '@payload-config'
import { getPayload } from 'payload'

import { settlePlanPayment } from './invoices'

/** Our tran_ids: letters and digits, at most 20 */
const TRAN_ID = /^[A-Za-z0-9]{1,20}$/

/** ABA sends JSON (or a form): only its `tran_id` is read — never its status */
async function readTranId(request: Request): Promise<string | null> {
     try {
          const type = request.headers.get('content-type') ?? ''
          const value = type.includes('application/json')
               ? ((await request.json()) as Record<string, unknown>).tran_id
               : (await request.formData()).get('tran_id')
          return typeof value === 'string' && TRAN_ID.test(value) ? value : null
     } catch {
          return null
     }
}

/**
 * POST /payway/plan-callback: tok-scan's OWN ABA account says a plan payment changed (separate
 * from /payway/callback, the restaurants' guest payments). Public — so the body is never trusted:
 * the invoice is found by its `tran_id`, then ABA is asked (signed with tok-scan's key) and the
 * answer settles it. Always 200, so ABA doesn't retry forever.
 */
export async function planAbaCallback(request: Request): Promise<Response> {
     const tranId = await readTranId(request)
     if (tranId) {
          const payload = await getPayload({ config })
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
