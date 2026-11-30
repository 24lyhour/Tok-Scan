'use client'

import {
     Clock,
     ExternalLink,
     Eye,
     ImageIcon,
     MapPin,
     Pencil,
     Phone,
     Settings,
     Wifi,
} from 'lucide-react'
import Link from 'next/link'
import { type ReactNode, useState } from 'react'

import { useTranslations } from '@/i18n/client'
import { SOCIAL_NETWORK_NAMES, SOCIAL_NETWORKS } from '@/modules/tenancy/rules'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { interpolate } from '@/shared/i18n/format'
import { pickText } from '@/shared/i18n/translated-text'

import type { RestaurantProfile } from '../../server/profile'
import { ProfileFormModal } from './form'

const buttonClass =
     'inline-flex h-10 items-center gap-1.5 rounded-xl border border-line bg-white px-3 text-sm font-semibold text-ink hover:bg-paper'

/**
 * Profile tab: what guests see at the top of the menu. The organization's part (logo, cover,
 * description, social links) is edited in Settings → Restaurant profile; this branch's part
 * (phone, address, hours, Wi-Fi) right here in a drawer.
 */
export function ProfileSection({
     profile,
     canEdit,
     previewHref,
}: {
     profile: RestaurantProfile
     canEdit: boolean
     previewHref: string
}) {
     const { m, locale } = useTranslations('templates')
     const copy = m.profile
     const hoursText = useTranslations('onboarding').m.outlet
     const [open, setOpen] = useState(false)
     const notSet = <span className="text-ink-3">{copy.notSet}</span>
     const links = SOCIAL_NETWORKS.filter((n) => profile.social[n])

     return (
          <div className="space-y-5">
               <section className="overflow-hidden rounded-3xl border border-line bg-white">
                    <div className="relative h-40 bg-paper">
                         {profile.coverUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element -- stored cover photo
                              <img
                                   src={profile.coverUrl}
                                   alt=""
                                   className="size-full object-cover"
                              />
                         ) : (
                              <span className="flex size-full items-center justify-center text-ink-3">
                                   <ImageIcon aria-hidden className="size-8" />
                              </span>
                         )}
                         <span className="absolute -bottom-8 left-6 flex size-16 items-center justify-center overflow-hidden rounded-2xl border-4 border-white bg-paper text-ink-3">
                              {profile.logoUrl ? (
                                   // eslint-disable-next-line @next/next/no-img-element -- stored logo
                                   <img
                                        src={profile.logoUrl}
                                        alt=""
                                        className="size-full object-cover"
                                   />
                              ) : (
                                   <ImageIcon aria-hidden className="size-5" />
                              )}
                         </span>
                    </div>

                    <div className="px-6 pt-11 pb-6">
                         <div className="flex flex-wrap items-start justify-between gap-3">
                              <div className="min-w-0">
                                   <h2 className="text-lg font-bold text-ink">{profile.name}</h2>
                                   <p className="mt-0.5 max-w-xl text-sm text-ink-2">
                                        {pickText(profile.description, locale) || notSet}
                                   </p>
                              </div>
                              <div className="flex flex-wrap gap-2">
                                   <a
                                        href={previewHref}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className={buttonClass}
                                   >
                                        <Eye aria-hidden className="size-4" />
                                        {m.preview}
                                        <ExternalLink aria-hidden className="size-3.5 text-ink-3" />
                                   </a>
                                   {canEdit && (
                                        <Link
                                             href={APP_ROUTES.settingsProfile}
                                             className={buttonClass}
                                        >
                                             <Settings aria-hidden className="size-4" />
                                             {copy.editInSettings}
                                        </Link>
                                   )}
                              </div>
                         </div>
                         <p className="mt-4 text-sm text-ink-2">
                              <span className="font-semibold">{copy.social}:</span>{' '}
                              {links.length
                                   ? links.map((n) => SOCIAL_NETWORK_NAMES[n]).join(' · ')
                                   : notSet}
                         </p>
                         <p className="mt-3 text-xs text-ink-3">{copy.orgNote}</p>
                    </div>
               </section>

               <section className="rounded-3xl border border-line bg-white p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                         <h2 className="text-base font-bold text-ink">
                              {interpolate(copy.branchTitle, { outlet: profile.outletName })}
                         </h2>
                         {canEdit && (
                              <button
                                   type="button"
                                   onClick={() => setOpen(true)}
                                   className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800"
                              >
                                   <Pencil aria-hidden className="size-4" />
                                   {copy.edit}
                              </button>
                         )}
                    </div>
                    <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                         <Item icon={<Phone className="size-4" />} label={copy.phone}>
                              {profile.phone || notSet}
                         </Item>
                         <Item icon={<MapPin className="size-4" />} label={copy.address}>
                              {profile.address || notSet}
                         </Item>
                         <Item icon={<Clock className="size-4" />} label={hoursText.hours}>
                              {profile.hours.days.length
                                   ? `${profile.hours.days.map((d) => hoursText.days[d]).join(' · ')} · ${profile.hours.opens}–${profile.hours.closes}`
                                   : notSet}
                         </Item>
                         <Item icon={<Wifi className="size-4" />} label={copy.wifi}>
                              {profile.wifi.name
                                   ? `${profile.wifi.name} · ${'•'.repeat(Math.min(profile.wifi.password.length, 8))}`
                                   : notSet}
                         </Item>
                    </dl>
               </section>

               {canEdit && (
                    <ProfileFormModal isOpen={open} onOpenChange={setOpen} profile={profile} />
               )}
          </div>
     )
}

function Item({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
     return (
          <div className="flex gap-2.5 rounded-xl bg-paper/60 p-3">
               <span aria-hidden className="mt-0.5 text-brand-700">
                    {icon}
               </span>
               <div className="min-w-0">
                    <dt className="text-xs text-ink-3">{label}</dt>
                    <dd className="truncate text-ink">{children}</dd>
               </div>
          </div>
     )
}
