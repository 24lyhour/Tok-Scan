'use client'

import type { ReactNode } from 'react'

import { useTranslations } from '@/i18n/client'
import type { Permissions } from '@/modules/core'
import { ShellSidebar } from '@/shared/components/shell'

import { canSee, NAV, type NavItemId } from './nav'

/**
 * Restaurant app sidebar (guide p.8 / p.24): the shared green ShellSidebar with this app's menu
 * (nav.ts), the organization/outlet switcher and the plan + user cards. Only the items this
 * person may use (the owner: all; a staff member on a staff device: their role's — guide p.17).
 */
export function Sidebar({
     switcher,
     footer,
     qrUnlocked,
     access,
     hidden = [],
}: {
     /** What the person working may do, and whether this is a staff device */
     access: { can: Permissions; staffMode: boolean }
     /** Organization / outlet switcher */
     switcher: ReactNode
     /** Plan card + user card (bottom) */
     footer: ReactNode
     /** QR codes open only once the menu exists */
     qrUnlocked: boolean
     /** Not used at this branch (Kitchen display switched off) */
     hidden?: readonly NavItemId[]
}) {
     const { m } = useTranslations('workspace')
     const common = useTranslations('common').m

     return (
          <ShellSidebar
               tone="green"
               header={switcher}
               footer={footer}
               labels={{
                    main: m.nav.main,
                    open: m.nav.open,
                    close: common.actions.close,
                    soon: common.states.soon,
                    locked: m.nav.locked,
               }}
               groups={NAV.flatMap(({ group, items }) => {
                    const shown = items.filter(
                         (item) => canSee(item, access) && !hidden.includes(item.id),
                    )
                    return shown.length
                         ? [
                                {
                                     id: group,
                                     label: m.nav.groups[group],
                                     items: shown.map(({ need: _need, ...item }) => ({
                                          ...item,
                                          label: m.nav.items[item.id],
                                          locked: Boolean(item.lockable && !qrUnlocked),
                                     })),
                                },
                           ]
                         : []
               })}
          />
     )
}
