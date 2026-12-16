import { CalendarCheck, FileSpreadsheet, Gift, Send, Zap, type LucideIcon } from 'lucide-react'

import type { LandingContent } from '@/i18n/messages'
import { Reveal } from '@/shared/components/motion/reveal'

import { links, trustIds } from '../data'
import { Container, CtaLink, SectionHeading } from './primitives'

const trustIcon: Record<(typeof trustIds)[number], LucideIcon> = {
     trial: Gift,
     setup: Zap,
     data: FileSpreadsheet,
     contract: CalendarCheck,
}

/**
 * Start with no risk (after Pricing): the owner's last worries before paying — the free trial, how
 * quick the setup is, their data, no contract — and a way to talk to the tok-scan team on Telegram.
 * Only what the product and plans really do (the FAQ says the same); no invented numbers.
 */
export function Trust({ m }: { m: LandingContent['trust'] }) {
     return (
          <section id="start" aria-labelledby="trust-title" className="pb-4">
               <Container>
                    {/* Phones: heading, the four points, then help. Wide: heading and help on the left */}
                    <div className="grid gap-10 rounded-[20px] border border-line bg-white p-6 sm:p-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:grid-rows-[auto_1fr] lg:gap-x-14">
                         <SectionHeading
                              id="trust-title"
                              eyebrow={m.eyebrow}
                              title={m.title}
                              body={m.body}
                              align="left"
                         />
                         <ul className="grid content-start gap-x-8 gap-y-8 sm:grid-cols-2 lg:col-start-2 lg:row-span-2 lg:row-start-1">
                              {trustIds.map((id, i) => {
                                   const item = m.items[id]
                                   const Icon = trustIcon[id]
                                   return (
                                        <Reveal as="li" key={id} delay={i * 80} data-trust={id}>
                                             <span className="inline-flex size-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                                                  <Icon aria-hidden className="size-5" />
                                             </span>
                                             <h3 className="mt-4 text-lg font-semibold text-ink">
                                                  {item.title}
                                             </h3>
                                             <p className="mt-2 text-sm leading-relaxed text-ink-2">
                                                  {item.body}
                                             </p>
                                        </Reveal>
                                   )
                              })}
                         </ul>
                         <Reveal
                              data-testid="trust-help"
                              className="self-end rounded-[14px] bg-brand-700 p-5 text-white"
                         >
                              <p className="font-semibold">{m.help.title}</p>
                              <p className="mt-1 text-sm text-white/80">{m.help.body}</p>
                              <CtaLink href={links.telegram} variant="saffron" className="mt-4">
                                   <Send aria-hidden />
                                   {m.help.cta}
                              </CtaLink>
                              <p className="mt-2 text-xs text-white/70">{links.telegramHandle}</p>
                         </Reveal>
                    </div>
               </Container>
          </section>
     )
}
