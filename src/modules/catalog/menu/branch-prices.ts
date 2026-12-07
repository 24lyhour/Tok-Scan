/**
 * Prices per branch (decided 2026-12-07), pure: a dish as one branch sells it. The menu is shared by
 * every branch; a branch may change a dish's price (empty = the menu price) or sell it out there
 * only. A dish switched off for every branch (Available off) stays sold out everywhere.
 */
import type { MenuDish } from '../types'

/** One branch's change to one dish (`outlet-product-overrides`) */
export type BranchOverride = { price: number | null; soldOut: boolean }

/** The dish at a branch: its price there, sold out there or everywhere */
export function atBranch<D extends Pick<MenuDish, 'price' | 'available'>>(
     dish: D,
     override: BranchOverride | undefined,
): D {
     if (!override) return dish
     return {
          ...dish,
          price: override.price ?? dish.price,
          available: dish.available && !override.soldOut,
     }
}

/** Does a branch change anything for this dish? (no price and not sold out = nothing to keep) */
export const changesDish = (o: BranchOverride) => o.price !== null || o.soldOut
