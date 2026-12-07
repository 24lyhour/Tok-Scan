import type { CollectionBeforeDeleteHook } from 'payload'

/**
 * A deleted dish takes its prices per branch with it (`outlet-product-overrides` rows must point to
 * a dish), in the same request — so in the same transaction as the delete.
 */
export const deleteBranchPrices: CollectionBeforeDeleteHook = async ({ id, req }) => {
     await req.payload.delete({
          collection: 'outlet-product-overrides',
          where: { product: { equals: id } },
          overrideAccess: true,
          req,
     })
}
