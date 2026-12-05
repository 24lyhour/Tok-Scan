import { CalendarDays, Check, ChevronRight, QrCode } from 'lucide-react'

import type { LandingContent } from '@/i18n/messages'
import { links } from '../data'
import { HeroVisual } from './hero-visual'
import { Container, CtaLink } from './primitives'

export function Hero({ m }: { m: LandingContent['hero'] }) {
     return (
          <section
               aria-labelledby="hero-title"
               className="relative isolate overflow-hidden bg-brand-900 text-white"
          >
               {/* soft green glow behind the product, as on the guide cover */}
               <div
                    aria-hidden
                    className="absolute inset-0 -z-10 bg-[radial-gradient(60%_70%_at_80%_40%,var(--color-glow-brand),transparent_70%)]"
               />
               <Container className="grid items-center gap-12 py-14 sm:py-20 lg:grid-cols-[1.05fr_1fr] lg:gap-8 lg:py-24">
                    {/* No scroll-reveal here: the hero is the first thing on screen, so it must paint
                        at once (a fade-in waiting for JavaScript made phones' LCP ~4 s). */}
                    <div>
                         {/* The pill is part of the <h1>: its "QR menu … Cambodian restaurants" words
                             are what people search for, so the main heading carries them (SEO). */}
                         <h1 id="hero-title">
                              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-saffron-300">
                                   <QrCode aria-hidden className="size-3.5" />
                                   {m.eyebrow}
                              </span>{' '}
                              <span className="mt-6 block text-[2.625rem] leading-[1.02] font-bold tracking-[-0.04em] sm:text-6xl lg:text-[4.25rem]">
                                   {m.titleLine1} <br />
                                   <span className="text-saffron-500">{m.titleLine2}</span>
                              </span>
                         </h1>

                         <p className="mt-6 max-w-xl text-base text-pretty text-white/75 sm:text-lg">
                              <span className="sm:hidden">{m.bodyShort}</span>
                              <span className="hidden sm:inline">{m.body}</span>
                         </p>

                         {/* All in one: QR menu, POS, kitchen, cash drawer, staff, reports, branches */}
                         <ul
                              aria-label={m.includesLabel}
                              className="mt-5 flex max-w-xl flex-wrap gap-2"
                         >
                              {m.includes.map((item) => (
                                   <li
                                        key={item}
                                        className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white"
                                   >
                                        <Check aria-hidden className="size-3.5 text-saffron-300" />
                                        {item}
                                   </li>
                              ))}
                         </ul>

                         {/* Stacked full-width on mobile so the CTA sits in the thumb zone (guide L01) */}
                         <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                              <CtaLink
                                   href={links.signup}
                                   variant="saffron"
                                   size="lg"
                                   className="w-full sm:w-auto"
                              >
                                   {m.primaryCta}
                                   <ChevronRight aria-hidden />
                              </CtaLink>
                              <CtaLink
                                   href={links.demo}
                                   variant="outlineLight"
                                   size="lg"
                                   className="w-full sm:w-auto"
                              >
                                   <CalendarDays aria-hidden />
                                   {m.secondaryCta}
                              </CtaLink>
                         </div>

                         <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm text-white/70">
                              {m.checks.map((c) => (
                                   <li key={c} className="inline-flex items-center gap-1.5">
                                        <Check aria-hidden className="size-4 text-brand-300" />
                                        {c}
                                   </li>
                              ))}
                         </ul>

                         <ul aria-label={m.paymentsLabel} className="mt-6 flex flex-wrap gap-2">
                              {m.payments.map((p) => (
                                   <li
                                        key={p}
                                        className="rounded-lg border border-white/15 px-2.5 py-1 text-xs font-semibold text-white/85"
                                   >
                                        {p}
                                   </li>
                              ))}
                         </ul>
                    </div>

                    <HeroVisual label={m.visualLabel} m={m.visual} />
               </Container>
          </section>
     )
}
