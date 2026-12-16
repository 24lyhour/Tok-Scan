import { Check, X } from 'lucide-react'

import type { LandingContent } from '@/i18n/messages'
import { Reveal } from '@/shared/components/motion/reveal'

import { beforeAfterIds } from '../data'
import { Container, SectionHeading } from './primitives'

/**
 * Before / after: the everyday problems of a shop on paper next to the same moment with
 * tok-scan. Each "after" is something tok-scan does today. Desktop: two columns with their
 * labels on top; phone: each pair stacked, each side with its own label.
 */
export function BeforeAfter({ m }: { m: LandingContent['beforeAfter'] }) {
     return (
          <section
               id="before-after"
               aria-labelledby="before-after-title"
               className="pt-20 sm:pt-24"
          >
               <Container>
                    <SectionHeading
                         id="before-after-title"
                         eyebrow={m.eyebrow}
                         title={m.title}
                         body={m.body}
                    />
                    <Reveal className="mx-auto mt-12 max-w-4xl overflow-hidden rounded-[14px] border border-line bg-white">
                         {/* Column labels (desktop) */}
                         <div
                              aria-hidden
                              className="hidden grid-cols-2 border-b border-line text-sm font-semibold sm:grid"
                         >
                              <p className="px-5 py-3 text-ink-3">{m.without}</p>
                              <p className="bg-brand-50 px-5 py-3 text-brand-700">{m.with}</p>
                         </div>
                         <ul className="divide-y divide-line">
                              {beforeAfterIds.map((id) => {
                                   const row = m.rows[id]
                                   return (
                                        <li key={id} data-row={id} className="grid sm:grid-cols-2">
                                             <div className="flex gap-3 px-5 py-4">
                                                  <span className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-error/10 text-error">
                                                       <X aria-hidden className="size-3" />
                                                  </span>
                                                  <p className="text-sm leading-relaxed text-ink-2">
                                                       <span className="block text-xs font-semibold text-ink-3 sm:sr-only">
                                                            {m.without}
                                                       </span>
                                                       {row.before}
                                                  </p>
                                             </div>
                                             <div className="flex gap-3 bg-brand-50/60 px-5 py-4">
                                                  <span className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-brand-700 text-white">
                                                       <Check aria-hidden className="size-3" />
                                                  </span>
                                                  <p className="text-sm leading-relaxed font-medium text-ink">
                                                       <span className="block text-xs font-semibold text-brand-700 sm:sr-only">
                                                            {m.with}
                                                       </span>
                                                       {row.after}
                                                  </p>
                                             </div>
                                        </li>
                                   )
                              })}
                         </ul>
                    </Reveal>
               </Container>
          </section>
     )
}
