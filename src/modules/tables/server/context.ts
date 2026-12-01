import 'server-only'

import { getOrgContext, type OrgContext } from '@/modules/tenancy'

/**
 * Every tables page and action starts here: the owner's organization and current outlet, and
 * whether they may change tables (owner / admin). Shared with other app pages (tenancy).
 */
export const getTablesContext = getOrgContext

export type TablesContext = OrgContext
