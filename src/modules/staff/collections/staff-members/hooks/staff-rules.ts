import { APIError, type CollectionBeforeChangeHook } from 'payload'

import { limitsNow } from '@/modules/core/payload'
import { relationId } from '@/shared/lib/payload'

/**
 * The branch must be one of the staff member's own restaurant (Module 14 §5.2 rule 2), and an
 * ACTIVE staff member takes a plan seat (free trial 3 · Starter 5 · Growth 25 · Premium 50):
 * adding one, or switching one back on, is refused when every seat is taken — of the plan, or of a
 * smaller plan booked for the next period (`seatLimitBooked`). Throws error codes.
 */
export const staffRules: CollectionBeforeChangeHook = async ({
     data,
     originalDoc,
     operation,
     req,
}) => {
     const tenant = relationId(data.tenant ?? originalDoc?.tenant)
     const outletId = relationId(data.outlet ?? originalDoc?.outlet)
     if (!tenant || !outletId) return data

     const outlet = await req.payload
          .findByID({ collection: 'outlets', id: outletId, depth: 0, overrideAccess: true, req })
          .catch(() => null)
     if (!outlet || relationId(outlet.tenant) !== tenant) {
          throw new APIError('branchInvalid', 400, undefined, true)
     }

     const becomesActive =
          (data.active ?? originalDoc?.active ?? true) !== false &&
          (operation === 'create' || originalDoc?.active === false)
     if (!becomesActive) return data
     const organization = await req.payload
          .findByID({
               collection: 'organizations',
               id: tenant,
               depth: 0,
               overrideAccess: true,
               req,
          })
          .catch(() => null)
     if (!organization) return data
     const { limits, booked } = await limitsNow(req.payload, organization, req)
     if (!limits) return data
     const { totalDocs } = await req.payload.count({
          collection: 'staff-members',
          where: { tenant: { equals: tenant }, active: { not_equals: false } },
          overrideAccess: true,
          req,
     })
     if (totalDocs >= limits.staff) {
          throw new APIError(
               booked ? 'seatLimitBooked' : 'seatLimit',
               403,
               { limit: limits.staff },
               true,
          )
     }
     return data
}
