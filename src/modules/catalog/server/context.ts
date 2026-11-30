import 'server-only'

import { redirect } from 'next/navigation'
import { cache } from 'react'

import { MANAGER_ROLES, orgIdsWithRole } from '@/modules/core/payload'
import { getOnboardingContext, onboardingRoutes } from '@/modules/tenancy'

/**
 * Every menu page and action starts here: the signed-in owner's organization (the menu is
 * shared by its outlets) and whether they may change it (owner / admin). Cached per request.
 */
export const getMenuContext = cache(async () => {
     const { payload, user, organization, outlet } = await getOnboardingContext()
     if (!organization || !outlet) redirect(onboardingRoutes.resume)
     const canEdit = orgIdsWithRole(user, MANAGER_ROLES).includes(organization.id)
     return { payload, user, organization, outlet, canEdit }
})

export type MenuContext = Awaited<ReturnType<typeof getMenuContext>>
