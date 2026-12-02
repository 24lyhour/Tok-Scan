import type { Metadata } from 'next'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'

import { DeviceCard } from './components/device-card'
import { PermissionsCard } from './components/permissions-card'
import { StaffWorkspace } from './components/staff-workspace'
import { loadStaffPage } from './data'

export async function staffMembersMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('staff')
     return { title: m.meta.title }
}

/**
 * /staff — the owner's team page (Module 12 spec §6): the branch's staff and who is working,
 * add / edit / switch off, the roles & permissions matrix, and staff mode for a device.
 */
export async function StaffMembersPage() {
     const view = await loadStaffPage()
     const { m } = await getTranslations('staff')
     return (
          <TranslationsProvider namespaces={['staff']}>
               <div className="space-y-6">
                    <StaffWorkspace
                         rows={view.rows}
                         shifts={view.shifts}
                         seats={view.seats}
                         branch={view.branch}
                    />
                    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
                         <PermissionsCard m={m} />
                         <DeviceCard branch={view.branch} />
                    </div>
               </div>
          </TranslationsProvider>
     )
}
