import 'server-only'

import type { Payload } from 'payload'

import { decryptSecret } from '../server/secret'
import type { AbaPaywayView } from '../types'

/** This restaurant's ABA PayWay row, as Settings → Payments shows it (null: not set up) */
export async function loadAbaView(
     payload: Payload,
     organizationId: number,
): Promise<AbaPaywayView | null> {
     const { docs } = await payload.find({
          collection: 'payment-methods',
          where: { tenant: { equals: organizationId }, provider: { equals: 'aba_payway' } },
          limit: 1,
          pagination: false,
          depth: 0,
          overrideAccess: true,
          showHiddenFields: true,
     })
     const row = docs[0]
     if (!row) return null
     return {
          merchantId: row.merchantId,
          hasKey: !!row.apiKey && decryptSecret(row.apiKey) !== null,
          sandbox: row.sandbox ?? true,
          active: row.active ?? false,
          check: row.checkedAt
               ? { at: row.checkedAt, ok: row.checkOk ?? false, message: row.checkMessage ?? '' }
               : null,
     }
}
