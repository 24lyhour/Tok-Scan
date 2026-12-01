import 'server-only'

import type { Payload } from 'payload'

/**
 * Is this menu one of the restaurant's own? (null = Auto, always fine.) Checked by the actions
 * before saving, for a clear `menuInvalid`; the collection hook checks it again on every write.
 */
export async function isOwnMenu(
     payload: Payload,
     organizationId: number,
     menuId: number | null,
): Promise<boolean> {
     if (menuId === null) return true
     const { totalDocs } = await payload.count({
          collection: 'menus',
          where: { id: { equals: menuId }, tenant: { equals: organizationId } },
          overrideAccess: true,
     })
     return totalDocs === 1
}
