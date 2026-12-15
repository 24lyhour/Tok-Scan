import type { Metadata } from 'next'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { interpolate, localizeDigits } from '@/shared/i18n/format'

import { STAFF_ROLES } from '../collections/staff-members/constants'

import { DeviceCard } from './components/device-card'
import { PermissionsCard } from './components/permissions-card'
import { StaffWorkspace } from './components/staff-workspace'
import { loadStaffPage } from './data'

export async function staffMembersMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('staff')
     return { title: m.meta.title }
}

/**
 * /staff — the owner's team page (Module 12 spec §6): the restaurant's staff (every branch) and who is working,
 * add / edit / switch off, the roles & permissions matrix, and staff mode for a device.
 */
export async function StaffMembersPage() {
     const view = await loadStaffPage()
     const { m, locale } = await getTranslations('staff')
     const counts = Object.fromEntries(
          STAFF_ROLES.map((role) => [
               role,
               view.rows.filter((r) => r.active && r.role === role).length,
          ]),
     ) as Record<(typeof STAFF_ROLES)[number], number>
     return (
          <TranslationsProvider namespaces={['staff']}>
               <div className="space-y-6">
                    <StaffWorkspace
                         rows={view.rows}
                         branches={view.branches}
                         currentBranch={view.currentBranch}
                         branch={view.branch}
                         seats={view.seats}
                    />
                    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
                         <PermissionsCard
                              m={m}
                              counts={counts}
                              format={(count) =>
                                   localizeDigits(
                                        interpolate(m.permissions.count, { count }),
                                        locale,
                                   )
                              }
                         />
                         <DeviceCard
                              branch={view.branch}
                              devices={view.devices}
                              branches={view.branches}
                         />
                    </div>
               </div>
          </TranslationsProvider>
     )
}
