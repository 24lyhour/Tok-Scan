'use client'

import {
     ArrowRight,
     Calculator,
     ChartColumn,
     ChefHat,
     QrCode,
     Smartphone,
     Wallet,
     type LucideIcon,
} from 'lucide-react'
import Link from 'next/link'
import { type KeyboardEvent, useRef, useState } from 'react'

import type { LandingContent } from '@/i18n/messages'
import type { Locale } from '@/shared/i18n/locales'
import { cn } from '@/shared/lib/utils'

import { guidePath } from '../../guides/data'
import { ScreenshotFrame } from '../../guides/screenshot'
import { showcaseIds } from '../data'
import { Container, SectionHeading } from './primitives'

type ShowcaseId = (typeof showcaseIds)[number]

const tabIcon: Record<ShowcaseId, LucideIcon> = {
     digitalMenu: QrCode,
     restaurantPos: Calculator,
     kitchenDisplay: ChefHat,
     cashDrawer: Wallet,
     khqrPayments: Smartphone,
     salesReports: ChartColumn,
}

/**
 * See tok-scan in action: REAL screenshots of the app (the guides' pictures, taken in a demo
 * restaurant by `yarn screens:guides`, in the visitor's language), one tab per screen — the
 * guest's menu, the POS, the kitchen, the cash drawer, KHQR and the reports — each with what it
 * does for the business and a link to its guide. Every panel is in the page (search engines, no
 * layout jump); a hidden one's picture loads only when its tab is opened.
 */
export function Showcase({ m, locale }: { m: LandingContent['showcase']; locale: Locale }) {
     const [active, setActive] = useState<ShowcaseId>(showcaseIds[0])
     const tabs = useRef<Partial<Record<ShowcaseId, HTMLButtonElement | null>>>({})

     // Arrow keys move between the tabs (and open them), Home / End to the first / last
     const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
          const i = showcaseIds.indexOf(active)
          const count = showcaseIds.length
          const next =
               event.key === 'ArrowRight'
                    ? (i + 1) % count
                    : event.key === 'ArrowLeft'
                      ? (i - 1 + count) % count
                      : event.key === 'Home'
                        ? 0
                        : event.key === 'End'
                          ? count - 1
                          : null
          if (next === null) return
          event.preventDefault()
          const id = showcaseIds[next]!
          setActive(id)
          tabs.current[id]?.focus()
     }

     return (
          <section
               id="screens"
               aria-labelledby="screens-title"
               className="overflow-hidden bg-brand-900 py-20 text-white sm:py-24"
          >
               <Container>
                    <SectionHeading
                         id="screens-title"
                         eyebrow={m.eyebrow}
                         title={m.title}
                         body={m.body}
                         tone="dark"
                    />
                    <div
                         role="tablist"
                         aria-label={m.tabs}
                         onKeyDown={onKeyDown}
                         className="-mx-4 mt-10 flex gap-2 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:justify-center sm:px-0"
                    >
                         {showcaseIds.map((id) => {
                              const Icon = tabIcon[id]
                              const selected = id === active
                              return (
                                   <button
                                        key={id}
                                        ref={(el) => {
                                             tabs.current[id] = el
                                        }}
                                        type="button"
                                        role="tab"
                                        id={`screen-tab-${id}`}
                                        aria-controls={`screen-panel-${id}`}
                                        aria-selected={selected}
                                        tabIndex={selected ? 0 : -1}
                                        onClick={() => setActive(id)}
                                        className={cn(
                                             'inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold whitespace-nowrap transition-colors duration-120 outline-none focus-visible:ring-3 focus-visible:ring-saffron-300',
                                             selected
                                                  ? 'bg-saffron-500 text-ink'
                                                  : 'border border-white/15 text-white/80 hover:bg-white/10 hover:text-white',
                                        )}
                                   >
                                        <Icon aria-hidden className="size-4" />
                                        {m.items[id].label}
                                   </button>
                              )
                         })}
                    </div>

                    {showcaseIds.map((id) => {
                         const item = m.items[id]
                         return (
                              <div
                                   key={id}
                                   role="tabpanel"
                                   id={`screen-panel-${id}`}
                                   aria-labelledby={`screen-tab-${id}`}
                                   hidden={id !== active}
                                   data-screen={id}
                                   className="mt-10 grid items-center gap-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,5fr)] lg:gap-14"
                              >
                                   <div className="max-w-md">
                                        <h3 className="text-2xl font-bold tracking-tight text-balance">
                                             {item.title}
                                        </h3>
                                        <p className="mt-3 text-base leading-relaxed text-white/75">
                                             {item.body}
                                        </p>
                                        <Link
                                             href={guidePath(id, locale)}
                                             className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-saffron-300 hover:text-saffron-500"
                                        >
                                             {m.guide}
                                             <ArrowRight aria-hidden className="size-4" />
                                        </Link>
                                   </div>
                                   <ScreenshotFrame
                                        id={id}
                                        locale={locale}
                                        alt={item.title}
                                        size="showcase"
                                   />
                              </div>
                         )
                    })}
                    <p className="mt-10 text-center text-xs text-white/50">{m.demo}</p>
               </Container>
          </section>
     )
}
