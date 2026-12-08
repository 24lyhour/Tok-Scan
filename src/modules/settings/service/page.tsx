import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { guestsPayFirst, usesKitchen, usesPosTables } from '@/modules/ordering/rules'
import { getOrgContext } from '@/modules/tenancy'
import { APP_ROUTES } from '@/shared/config/app-routes'

import { SettingsHeader } from '../components/settings-header'
import { ServiceEditor } from './form'

export async function serviceSettingsMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('settings')
     return { title: m.meta.service }
}

/**
 * /settings/service — how this branch serves (decision 2026-12-03): with the Kitchen Display
 * (orders are accepted, cooked, marked ready, served), or counter service (coffee shop, bakery:
 * POS orders are served at once and charged straight away; no Kitchen display in the menu).
 */
export async function ServiceSettingsPage() {
     const { outlet, canSetUp: canEdit, staffMode } = await getOrgContext()
     if (staffMode) redirect(APP_ROUTES.myShift)
     const { m } = await getTranslations('settings')

     return (
          <TranslationsProvider namespaces={['settings']}>
               <div className="mx-auto max-w-3xl space-y-5">
                    <SettingsHeader
                         active="service"
                         title={m.service.title}
                         subtitle={m.service.subtitle}
                    />
                    {/* Re-mounts with the saved values when the branch changes elsewhere */}
                    <ServiceEditor
                         key={outlet.updatedAt}
                         kitchenDisplay={usesKitchen(outlet)}
                         posTables={usesPosTables(outlet)}
                         guestPayFirst={guestsPayFirst(outlet)}
                         branch={outlet.name}
                         canEdit={canEdit}
                    />
               </div>
          </TranslationsProvider>
     )
}
