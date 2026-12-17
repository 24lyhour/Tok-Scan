import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { autoPrintsReceipt } from '@/modules/billing/rules'
import { autoPrintsKitchen } from '@/modules/ordering/rules'
import { getOrgContext } from '@/modules/tenancy'
import { APP_ROUTES } from '@/shared/config/app-routes'

import { SettingsHeader } from '../components/settings-header'
import { PrinterSettingsEditor } from './form'

export async function printerSettingsMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('settings')
     return { title: m.meta.printer }
}

/**
 * /settings/printer — receipts on paper (decided 2026-12-17): this device's printer (print here or
 * not, a test page), then the branch's Auto print (the receipt by itself after each payment, or
 * tap Print receipt).
 */
export async function PrinterSettingsPage() {
     const { outlet, canSetUp: canEdit, staffMode } = await getOrgContext()
     if (staffMode) redirect(APP_ROUTES.myShift)
     const { m } = await getTranslations('settings')

     return (
          <TranslationsProvider namespaces={['settings', 'billing']}>
               <div className="mx-auto max-w-3xl space-y-5">
                    <SettingsHeader
                         active="printer"
                         title={m.printer.title}
                         subtitle={m.printer.subtitle}
                    />
                    {/* Re-mounts with the saved values when the branch changes elsewhere */}
                    <PrinterSettingsEditor
                         key={outlet.updatedAt}
                         autoPrintReceipt={autoPrintsReceipt(outlet)}
                         autoPrintKitchen={autoPrintsKitchen(outlet)}
                         branch={outlet.name}
                         canEdit={canEdit}
                    />
               </div>
          </TranslationsProvider>
     )
}
