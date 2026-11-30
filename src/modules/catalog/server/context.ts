import 'server-only'

import { getOrgContext, type OrgContext } from '@/modules/tenancy'

/**
 * Every menu page and action starts here: the owner's organization (the menu is shared by its
 * outlets) and whether they may change it (owner / admin). Shared with other app pages
 * (tenancy `getOrgContext`).
 */
export const getMenuContext = getOrgContext

export type MenuContext = OrgContext
