import { redirect } from 'next/navigation'
import { ExternalLink, Eye } from 'lucide-react'
import type { Metadata } from 'next'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { getOrgContext } from '@/modules/tenancy'
import { organizationProfileOf } from '@/modules/tenancy/rules'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { MediaLibrary } from '@/modules/media'

import { SettingsHeader } from '../components/settings-header'
import { RestaurantProfileEditor } from './form'

export async function restaurantProfileMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('settings')
     return { title: m.meta.profile }
}

/**
 * /settings/profile — the organization's profile, the same for every branch: logo, cover,
 * description, social links. Guests see it on the menu (Menu design → Profile adds each branch's
 * Wi-Fi, phone, address and hours).
 */
export async function RestaurantProfilePage() {
     const { organization, canSetUp: canEdit, staffMode } = await getOrgContext()
     if (staffMode) redirect(APP_ROUTES.myShift)
     const { m } = await getTranslations('settings')

     return (
          <TranslationsProvider namespaces={['settings']}>
               <MediaLibrary>
                    <div className="mx-auto max-w-3xl space-y-5">
                         <SettingsHeader
                              active="profile"
                              title={m.profile.title}
                              subtitle={m.profile.subtitle}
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
                         <RestaurantProfileEditor
                              version={organization.updatedAt}
                              values={organizationProfileOf(organization)}
                              canEdit={canEdit}
                         />
                    </div>
               </MediaLibrary>
          </TranslationsProvider>
     )
}
