import { ChartColumn, ShieldCheck, Timer, Wallet, type LucideIcon } from 'lucide-react'

import type { LandingContent } from '@/i18n/messages'
import { Reveal } from '@/shared/components/motion/reveal'

import { benefitIds } from '../data'
import { Container, SectionHeading } from './primitives'

const benefitIcon: Record<(typeof benefitIds)[number], LucideIcon> = {
     cash: ShieldCheck,
     speed: Timer,
     numbers: ChartColumn,
     money: Wallet,
}

/**
 * Why owners choose tok-scan: four business results (less cash lost, faster service, clear
 * numbers, money straight to the owner), each with the features behind it. Right after the
 * hero: the owner's "what's in it for me" before the feature details. No invented numbers.
 */
export function Benefits({ m }: { m: LandingContent['benefits'] }) {
     return (
          <section id="benefits" aria-labelledby="benefits-title" className="pt-20 sm:pt-24">
               <Container>
                    <SectionHeading
                         id="benefits-title"
                         eyebrow={m.eyebrow}
                         title={m.title}
                         body={m.body}
                    />
                    <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                         {benefitIds.map((id, i) => {
                              const item = m.items[id]
                              const Icon = benefitIcon[id]
                              return (
                                   <Reveal
                                        as="li"
                                        key={id}
                                        delay={i * 80}
                                        data-benefit={id}
                                        className="flex flex-col rounded-[14px] border border-line bg-white p-5"
                                   >
                                        <span className="inline-flex size-11 items-center justify-center rounded-xl bg-brand-700 text-white">
                                             <Icon aria-hidden className="size-5" />
                                        </span>
                                        <h3 className="mt-4 text-lg font-semibold text-ink">
                                             {item.title}
                                        </h3>
                                        <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-2">
                                             {item.body}
                                        </p>
                                        <p className="mt-4 self-start rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700">
                                             {item.proof}
                                        </p>
                                   </Reveal>
                              )
                         })}
                    </ul>
               </Container>
          </section>
     )
}
