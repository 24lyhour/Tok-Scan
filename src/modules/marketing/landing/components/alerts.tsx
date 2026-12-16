import { Check, Clock, FileSpreadsheet, Receipt, Send, Undo2, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import type { LandingContent } from '@/i18n/messages'
import { Reveal } from '@/shared/components/motion/reveal'
import { cn } from '@/shared/lib/utils'

import { alertIds } from '../data'
import { Container, Eyebrow } from './primitives'

type AlertId = (typeof alertIds)[number]

const alertArt: Record<AlertId, { icon: LucideIcon; tone: string }> = {
     receipt: { icon: Receipt, tone: 'bg-brand-50 text-brand-700' },
     refund: { icon: Undo2, tone: 'bg-error/10 text-error' },
     summary: { icon: FileSpreadsheet, tone: 'bg-info/10 text-info' },
     shifts: { icon: Clock, tone: 'bg-saffron-100 text-ink' },
}

/**
 * Telegram alerts: a receipt for every payment, refunds, the daily sales report (with the Excel
 * file) and staff clock in & out, sent to the restaurant's Telegram group (Settings →
 * Notifications). Next to it, a sample of the group chat: the real messages, shortened.
 */
export function Alerts({ m }: { m: LandingContent['alerts'] }) {
     return (
          <section id="alerts" aria-labelledby="alerts-title" className="py-20 sm:py-24">
               <Container className="grid items-center gap-12 lg:grid-cols-2">
                    <Reveal>
                         <Eyebrow>{m.eyebrow}</Eyebrow>
                         <h2
                              id="alerts-title"
                              className="mt-3 text-3xl font-bold tracking-tight text-balance text-ink sm:text-4xl"
                         >
                              {m.title}
                         </h2>
                         <p className="mt-4 text-base text-pretty text-ink-2 sm:text-lg">
                              {m.body}
                         </p>
                         <ul className="mt-8 grid gap-5 sm:grid-cols-2">
                              {alertIds.map((id) => {
                                   const item = m.items[id]
                                   const { icon: Icon, tone } = alertArt[id]
                                   return (
                                        <li key={id} data-alert={id} className="flex gap-3">
                                             <span
                                                  className={cn(
                                                       'inline-flex size-10 shrink-0 items-center justify-center rounded-xl',
                                                       tone,
                                                  )}
                                             >
                                                  <Icon aria-hidden className="size-5" />
                                             </span>
                                             <div>
                                                  <h3 className="font-semibold text-ink">
                                                       {item.title}
                                                  </h3>
                                                  <p className="mt-1 text-sm leading-relaxed text-ink-2">
                                                       {item.body}
                                                  </p>
                                             </div>
                                        </li>
                                   )
                              })}
                         </ul>
                         <p className="mt-8 flex items-start gap-2 rounded-lg bg-brand-50 px-3 py-2 text-sm text-brand-700">
                              <Check aria-hidden className="mt-0.5 size-4 shrink-0" />
                              {m.setup}
                         </p>
                    </Reveal>

                    <Reveal delay={120}>
                         <TelegramChat chat={m.chat} />
                    </Reveal>
               </Container>
          </section>
     )
}

/** The sample group chat (decorative: the list on the left says the same in words) */
function TelegramChat({ chat }: { chat: LandingContent['alerts']['chat'] }) {
     return (
          <div
               aria-hidden
               className="mx-auto w-full max-w-sm overflow-hidden rounded-[22px] border border-line bg-white shadow-card"
          >
               <div className="flex items-center gap-3 bg-brand-900 px-4 py-3 text-white">
                    <span className="inline-flex size-9 items-center justify-center rounded-full bg-brand-700">
                         <Send className="size-4" />
                    </span>
                    <div className="min-w-0">
                         <p className="truncate text-sm font-semibold">{chat.group}</p>
                         <p className="text-xs text-white/60">{chat.bot}</p>
                    </div>
               </div>
               <div className="space-y-3 bg-brand-50 p-4">
                    <Message lines={chat.receipt} quote={[2, 4]} />
                    <Message lines={chat.summary}>
                         <span className="mt-2 flex items-center gap-2 rounded-lg bg-paper px-2.5 py-2 text-xs font-medium text-ink">
                              <FileSpreadsheet className="size-4 shrink-0 text-success" />
                              {chat.file}
                         </span>
                    </Message>
                    <Message lines={chat.clockIn} />
               </div>
          </div>
     )
}

/** One bot message: the first line bold; lines [from, to) boxed like Telegram's quote */
function Message({
     lines,
     quote,
     children,
}: {
     lines: string[]
     quote?: [number, number]
     children?: ReactNode
}) {
     const [title, ...rest] = lines
     const inQuote = (i: number) => !!quote && i + 1 >= quote[0] && i + 1 < quote[1]
     return (
          <div className="max-w-[88%] rounded-2xl rounded-tl-md bg-white px-3.5 py-2.5 text-[0.8125rem] leading-relaxed text-ink shadow-header">
               <p className="font-semibold">{title}</p>
               {rest.map((line, i) => (
                    <p
                         key={i}
                         className={cn(inQuote(i) && 'border-l-2 border-brand-300 pl-2 text-ink-2')}
                    >
                         {line}
                    </p>
               ))}
               {children}
          </div>
     )
}
