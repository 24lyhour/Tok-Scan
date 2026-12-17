import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { autoPrintsReceipt, autoSendsOffline } from '@/modules/billing/rules'
import { getOrgContext } from '@/modules/tenancy'
import { APP_ROUTES } from '@/shared/config/app-routes'

import { SettingsHeader } from '../components/settings-header'
import { PosSettingsEditor } from './form'

export async function posSettingsMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('settings')
     return { title: m.meta.pos }
}

/**
 * /settings/pos — this branch's POS (decided 2026-12-17): the receipt printer (print by itself
 * after each payment, or tap Print receipt) and offline sales (sent by themselves once the
 * internet is back, or the cashier is asked).
 */
export async function PosSettingsPage() {
     const { outlet, canSetUp: canEdit, staffMode } = await getOrgContext()
     if (staffMode) redirect(APP_ROUTES.myShift)
     const { m } = await getTranslations('settings')

     return (
          <TranslationsProvider namespaces={['settings']}>
               <div className="mx-auto max-w-3xl space-y-5">
                    <SettingsHeader active="pos" title={m.pos.title} subtitle={m.pos.subtitle} />
                    {/* Re-mounts with the saved values when the branch changes elsewhere */}
                    <PosSettingsEditor
                         key={outlet.updatedAt}
                         autoPrintReceipt={autoPrintsReceipt(outlet)}
                         offlineAutoSync={autoSendsOffline(outlet)}
                         branch={outlet.name}
                         canEdit={canEdit}
                    />
               </div>
          </TranslationsProvider>
     )
}
