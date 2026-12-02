import type { CollectionBeforeChangeHook } from 'payload'

import { placeInShift, shiftsFor } from '@/modules/tenancy/rules'
import { relationId } from '@/shared/lib/payload'

/**
 * A new order gets its business day and shift (Sales summary report), from its branch's shifts
 * at the moment it is placed — so changing the shifts later never rewrites past reports.
 */
export const stampShift: CollectionBeforeChangeHook = async ({ data, operation, req }) => {
     if (operation !== 'create') return data
     const outletId = relationId(data.outlet)
     if (!outletId) return data
     const outlet = await req.payload.findByID({
          collection: 'outlets',
          id: outletId,
          depth: 0,
          select: { tenant: true, shiftMode: true, shifts: true },
          overrideAccess: true,
          req,
     })
     const orgId = relationId(outlet.tenant)
     const organization = orgId
          ? await req.payload.findByID({
                 collection: 'organizations',
                 id: orgId,
                 depth: 0,
                 select: { shifts: true },
                 overrideAccess: true,
                 req,
            })
          : {}
     const placedAt = data.placedAt ? new Date(data.placedAt).getTime() : Date.now()
     const { businessDay, shift } = placeInShift(placedAt, shiftsFor(organization, outlet))
     return { ...data, businessDay, shift: { key: shift?.key ?? null, name: shift?.name ?? null } }
}
