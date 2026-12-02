import { redirect } from 'next/navigation'
import { ExternalLink, Eye } from 'lucide-react'
import type { Metadata } from 'next'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { planOf } from '@/modules/core'
import { getOrgContext } from '@/modules/tenancy'
import { OUTLET_DEFAULTS } from '@/modules/tenancy/rules'
import { canUseMenuTemplate, MENU_TEMPLATE_IDS, menuTemplateOf } from '@/modules/templates/rules'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { isLocale } from '@/shared/i18n/locales'

import { SettingsHeader } from '../components/settings-header'
import { GuestMenuEditor } from './form'

export async function guestMenuSettingsMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('settings')
     return { title: m.meta.menu }
}

/**
 * /settings/menu — the guest menu's defaults for the whole organization: which design (only the
 * ones the plan unlocks), the language guests see first, and Riel prices under USD.
 */
export async function GuestMenuSettingsPage() {
     const { organization, outlet, canSetUp: canEdit, staffMode } = await getOrgContext()
     if (staffMode) redirect(APP_ROUTES.myShift)
     const { m } = await getTranslations('settings')
     const names = (await getTranslations('templates')).m.items
     const plan = planOf(organization)
     const templates = MENU_TEMPLATE_IDS.map((id) => ({
          id,
          name: names[id].name,
          locked: !canUseMenuTemplate(id, plan),
     }))

     return (
          <TranslationsProvider namespaces={['settings']}>
               <div className="mx-auto max-w-3xl space-y-5">
                    <SettingsHeader
                         active="menu"
                         title={m.menu.title}
                         subtitle={m.menu.subtitle}
                         action={
                              <a
                                   href={APP_ROUTES.menuPreview()}
                                   target="_blank"
                                   rel="noopener noreferrer"
                                   className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-line bg-white px-3 text-sm font-semibold text-ink hover:bg-paper"
                              >
                                   <Eye aria-hidden className="size-4" />
                                   {m.preview}
                                   <ExternalLink aria-hidden className="size-3.5 text-ink-3" />
                              </a>
                         }
                    />
                    <GuestMenuEditor
                         version={organization.updatedAt}
                         values={{
                              template: menuTemplateOf(organization.menuTemplate).id,
                              language: isLocale(organization.menuLanguage)
                                   ? organization.menuLanguage
                                   : 'en',
                              showKhr: organization.menuShowKhr ?? true,
                         }}
                         templates={templates}
                         exchangeRate={
                              outlet.currency?.exchangeRate ?? OUTLET_DEFAULTS.exchangeRate
                         }
                         canEdit={canEdit}
                    />
               </div>
          </TranslationsProvider>
     )
}
