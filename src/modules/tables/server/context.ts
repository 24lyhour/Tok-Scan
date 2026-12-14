import 'server-only'

import { cache } from 'react'

import { getOrgContext, getWritableOrgContext, type OrgContext } from '@/modules/tenancy'

/**
 * Every tables page and action starts here: the owner's organization and current outlet, and
 * whether they may change tables and print QR codes — the owner / an admin in their own browser,
 * never a device in staff mode (Module 12 spec §2). Shared with other app pages (tenancy).
 */
export const getTablesContext = cache(async (): Promise<OrgContext> => {
     const ctx = await getOrgContext()
     return { ...ctx, canEdit: ctx.canSetUp }
})

/** For tables actions: refused once the plan is locked (tenancy `getWritableOrgContext`) */
export const getWritableTablesContext = cache(async (): Promise<OrgContext> => {
     const ctx = await getWritableOrgContext()
     return { ...ctx, canEdit: ctx.canSetUp }
})

export type TablesContext = OrgContext
