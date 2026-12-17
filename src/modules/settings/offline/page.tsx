import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { autoSendsOffline } from '@/modules/billing/rules'
import { getOrgContext } from '@/modules/tenancy'
import { APP_ROUTES } from '@/shared/config/app-routes'

import { SettingsHeader } from '../components/settings-header'
import { OfflineSettingsEditor } from './form'

export async function offlineSettingsMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('settings')
     return { title: m.meta.offline }
}

/**
 * /settings/offline — selling with no internet (decided 2026-12-17): are offline sales sent by
 * themselves once the internet is back, or is the cashier asked first?
 */
export async function OfflineSettingsPage() {
     const { outlet, canSetUp: canEdit, staffMode } = await getOrgContext()
     if (staffMode) redirect(APP_ROUTES.myShift)
     const { m } = await getTranslations('settings')

     return (
          <TranslationsProvider namespaces={['settings']}>
               <div className="mx-auto max-w-3xl space-y-5">
                    <SettingsHeader
                         active="offline"
                         title={m.offline.title}
                         subtitle={m.offline.subtitle}
                    />
                    {/* Re-mounts with the saved values when the branch changes elsewhere */}
                    <OfflineSettingsEditor
                         key={outlet.updatedAt}
                         offlineAutoSync={autoSendsOffline(outlet)}
                         branch={outlet.name}
                         canEdit={canEdit}
                    />
               </div>
          </TranslationsProvider>
     )
}
