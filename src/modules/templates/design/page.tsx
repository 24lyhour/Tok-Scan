import { ArrowLeft } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { planOf } from '@/modules/core'
import { getOrgContext } from '@/modules/tenancy'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { cn } from '@/shared/lib/utils'

import { canUseMenuTemplate, MENU_TEMPLATE_IDS, menuTemplateOf } from '../menu-templates/registry'
import { profileOf } from '../server/profile'
import { TemplatePicker } from './components/template-picker'
import { ProfileSection } from './profile/profile-section'

type SearchParams = Promise<Record<string, string | string[] | undefined>>

export async function menuDesignMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('templates')
     return { title: m.meta.title }
}

/**
 * /menu/design — what guests see when they scan the QR. Two tabs: Design (6 templates; one free,
 * all from Growth) and Profile (logo, cover, description, Wi-Fi, contact, hours, social links).
 */
export async function MenuDesignPage({ searchParams }: { searchParams: SearchParams }) {
     const { organization, outlet, canEdit } = await getOrgContext()
     const { m } = await getTranslations('templates')
     const tab = (await searchParams).tab === 'profile' ? 'profile' : 'design'
     const plan = planOf(organization)
     const unlocked = MENU_TEMPLATE_IDS.filter((id) => canUseMenuTemplate(id, plan))
     const current = menuTemplateOf(organization.menuTemplate).id

     const tabLink = (id: 'design' | 'profile') => (
          <Link
               href={
                    id === 'design' ? APP_ROUTES.menuDesign : `${APP_ROUTES.menuDesign}?tab=profile`
               }
               aria-current={tab === id ? 'page' : undefined}
               className={cn(
                    'rounded-lg px-4 py-2 text-sm font-semibold',
                    tab === id ? 'bg-white text-ink shadow-sm' : 'text-ink-3 hover:text-ink',
               )}
          >
               {m.tabs[id]}
          </Link>
     )

     return (
          <TranslationsProvider namespaces={['templates', 'onboarding']}>
               <div className="space-y-5">
                    <div className="flex flex-wrap items-end justify-between gap-3">
                         <div>
                              <Link
                                   href={APP_ROUTES.menu}
                                   className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline"
                              >
                                   <ArrowLeft aria-hidden className="size-4" />
                                   {m.back}
                              </Link>
                              <p className="mt-2 max-w-2xl text-sm text-ink-3">{m.subtitle}</p>
                         </div>
                         <nav aria-label={m.title} className="flex gap-1 rounded-xl bg-paper p-1">
                              {tabLink('design')}
                              {tabLink('profile')}
                         </nav>
                    </div>
                    {tab === 'profile' ? (
                         <ProfileSection
                              profile={profileOf(organization, outlet)}
                              canEdit={canEdit}
                              previewHref={APP_ROUTES.menuPreview(current)}
                         />
                    ) : (
                         <TemplatePicker current={current} unlocked={unlocked} canEdit={canEdit} />
                    )}
               </div>
          </TranslationsProvider>
     )
}
