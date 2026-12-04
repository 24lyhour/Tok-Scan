/**
 * Sensitive billing actions (guide p.17 🛡, p.19 rule #9), pure: what each needs and who may
 * approve it. On a staff device the approver enters their PIN (re-entry, even a manager); the owner
 * signed in with their password is approval enough.
 */
import { DISCOUNT_LIMITS } from '../collections/discounts/constants'

/** The permission (Module 12 matrix) a discount of `percent` % needs */
export const discountPermission = (percent: number) =>
     percent > DISCOUNT_LIMITS.smallMax ? ('applyBigDiscount' as const) : ('applyDiscount' as const)

/** Does this action need a PIN on a staff device? (a small discount by a cashier doesn't) */
export const needsPin = (
     permission: 'applyDiscount' | 'applyBigDiscount' | 'voidPaidOrders' | 'issueRefunds',
) => permission !== 'applyDiscount'
