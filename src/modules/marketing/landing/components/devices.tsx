'use client'

import {
     Download,
     Laptop,
     Monitor,
     RefreshCw,
     Smartphone,
     TabletSmartphone,
     WifiOff,
     Zap,
     type LucideIcon,
} from 'lucide-react'
import { useSyncExternalStore } from 'react'

import type { LandingContent } from '@/i18n/messages'
import { Reveal } from '@/shared/components/motion/reveal'
import { cn } from '@/shared/lib/utils'
import { useInstallPrompt } from '@/shared/pwa/install-prompt'

import { deviceIds, devicePointIds, type DeviceId, type StoreLinks } from '../data'
import { Container, CtaLink, ctaClass, SectionHeading } from './primitives'

const pointIcon: Record<(typeof devicePointIds)[number], LucideIcon> = {
     offline: WifiOff,
     fast: Zap,
     updates: RefreshCw,
}

const deviceArt: Record<DeviceId, { icon: LucideIcon; tone: string }> = {
     android: { icon: Smartphone, tone: 'bg-brand-50 text-brand-700' },
     ios: { icon: TabletSmartphone, tone: 'bg-saffron-100 text-ink' },
     windows: { icon: Monitor, tone: 'bg-info/10 text-info' },
     mac: { icon: Laptop, tone: 'bg-progress/10 text-progress' },
}

/** The visitor's system, from the browser (null on the server and for other systems) */
function detectDevice(): DeviceId | null {
     const ua = navigator.userAgent
     if (/android/i.test(ua)) return 'android'
     // iPadOS says "Macintosh": a Mac with a touch screen is an iPad
     if (/iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1))
          return 'ios'
     if (/windows/i.test(ua)) return 'windows'
     if (/macintosh|mac os x/i.test(ua)) return 'mac'
     return null
}
const noSubscribe = () => () => {}

/**
 * Any device: install tok-scan from the browser on Android, iPhone / iPad, Windows and Mac
 * (the web app manifest, src/app/manifest.ts), the store apps once they are published, and a
 * one-tap Install button when the browser offers it (Chrome / Edge). The visitor's own system
 * is marked "This device".
 */
export function Devices({ m, stores }: { m: LandingContent['devices']; stores: StoreLinks }) {
     const device = useSyncExternalStore(noSubscribe, detectDevice, () => null)
     // Saved as the page starts, so the button shows even when the offer came before React
     const { canInstall, install } = useInstallPrompt()

     const hasActions = canInstall || stores.googlePlay || stores.microsoftStore
     return (
          <section id="devices" aria-labelledby="devices-title" className="py-20 sm:py-24">
               <Container>
                    <SectionHeading
                         id="devices-title"
                         eyebrow={m.eyebrow}
                         title={m.title}
                         body={m.body}
                    />
                    {hasActions && (
                         <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                              {canInstall && (
                                   <button
                                        type="button"
                                        onClick={install}
                                        className={ctaClass('primary', 'lg')}
                                   >
                                        <Download aria-hidden />
                                        {m.install}
                                   </button>
                              )}
                              {stores.googlePlay && (
                                   <CtaLink href={stores.googlePlay} variant="outline" size="lg">
                                        <Smartphone aria-hidden />
                                        {m.googlePlay}
                                   </CtaLink>
                              )}
                              {stores.microsoftStore && (
                                   <CtaLink
                                        href={stores.microsoftStore}
                                        variant="outline"
                                        size="lg"
                                   >
                                        <Monitor aria-hidden />
                                        {m.microsoftStore}
                                   </CtaLink>
                              )}
                         </div>
                    )}
                    <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                         {deviceIds.map((id, i) => {
                              const item = m.items[id]
                              const { icon: Icon, tone } = deviceArt[id]
                              const mine = id === device
                              return (
                                   <Reveal
                                        as="li"
                                        key={id}
                                        delay={i * 80}
                                        data-device={id}
                                        className={cn(
                                             'flex flex-col rounded-[14px] border bg-white p-5',
                                             mine
                                                  ? 'border-brand-500 ring-2 ring-brand-100'
                                                  : 'border-line',
                                        )}
                                   >
                                        <div className="flex items-start justify-between gap-2">
                                             <span
                                                  className={cn(
                                                       'inline-flex size-11 items-center justify-center rounded-xl',
                                                       tone,
                                                  )}
                                             >
                                                  <Icon aria-hidden className="size-5" />
                                             </span>
                                             {mine && (
                                                  <span className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700">
                                                       {m.yourDevice}
                                                  </span>
                                             )}
                                        </div>
                                        <h3 className="mt-4 font-semibold text-ink">
                                             {item.title}
                                        </h3>
                                        <ol className="mt-3 space-y-2">
                                             {item.steps.map((step, n) => (
                                                  <li
                                                       key={n}
                                                       className="flex gap-2.5 text-sm leading-relaxed text-ink-2"
                                                  >
                                                       <span
                                                            aria-hidden
                                                            className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-paper text-xs font-semibold text-ink"
                                                       >
                                                            {n + 1}
                                                       </span>
                                                       {step}
                                                  </li>
                                             ))}
                                        </ol>
                                   </Reveal>
                              )
                         })}
                    </ul>
                    {/* What the installed app does on its own: no internet, speed, updates */}
                    <ul className="mt-10 grid gap-6 sm:grid-cols-3">
                         {devicePointIds.map((id) => {
                              const Icon = pointIcon[id]
                              return (
                                   <li key={id} data-device-point={id} className="flex gap-3">
                                        <Icon
                                             aria-hidden
                                             className="mt-0.5 size-5 shrink-0 text-brand-500"
                                        />
                                        <div>
                                             <h3 className="text-sm font-semibold text-ink">
                                                  {m.points[id].title}
                                             </h3>
                                             <p className="mt-1 text-sm leading-relaxed text-ink-2">
                                                  {m.points[id].body}
                                             </p>
                                        </div>
                                   </li>
                              )
                         })}
                    </ul>
               </Container>
          </section>
     )
}
