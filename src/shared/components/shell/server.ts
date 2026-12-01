import 'server-only'

import { cookies } from 'next/headers'

import { SIDEBAR_COOKIE } from './sidebar-cookie'

/** Was the app sidebar collapsed? (cookie) — pass it to <ShellLayout collapsed> */
export async function sidebarCollapsed(): Promise<boolean> {
     return (await cookies()).get(SIDEBAR_COOKIE)?.value === 'collapsed'
}
