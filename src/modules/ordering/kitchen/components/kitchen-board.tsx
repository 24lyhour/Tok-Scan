'use client'

import { ArrowLeft, Volume2, VolumeX } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useRef, useState, useTransition } from 'react'

import { useTranslations } from '@/i18n/client'
import { RestaurantClock } from '@/shared/components/restaurant-clock'
import { toast } from '@/shared/components/toast'
import { interpolate, localizeDigits } from '@/shared/i18n/format'
import { cn } from '@/shared/lib/utils'

import { columnOf, KITCHEN_COLUMNS, type KitchenTarget } from '../../logic/kitchen'
import { kitchenStep } from '../actions'
import type { KitchenTicket } from '../data'
import { chime } from './chime'
import { useDoneLines, useSound } from './device-store'
import { TONE } from './kitchen-ui'
import { TicketCard } from './ticket-card'

/**
 * The kitchen display (Module 6, guide p.13 + p.28): a dark, high-contrast board in three columns —
 * New orders → Preparing → Ready to serve. Each ticket: the table as the biggest text, the order
 * number, items and source, a running timer (red outline + OVERDUE after 15 min), the dishes with
 * their choices, and notes in amber. Accept (= start cooking), Reject, Mark ready, Served. Dishes
 * can be ticked off (on this screen). New tickets pulse, pop up and chime. Phones / portrait
 * tablets swipe between the columns.
 */
export function KitchenBoard({
     tickets,
     syncedAt,
     organization,
     branch,
     back,
}: {
     tickets: KitchenTicket[]
     /** When the server read these tickets (ms) — the timers and "synced Ns ago" count from it */
     syncedAt: number
     organization: string
     branch: string
     back: { href: string; label: string }
}) {
     const { m, locale } = useTranslations('ordering')
     const copy = m.kitchen
     const [pending, startTransition] = useTransition()
     const [sound, setSound] = useSound()
     const [done, toggleDone] = useDoneLines()
     const n = (value: string | number) => localizeDigits(value, locale)

     // The server's clock, ticking: this device's clock may be wrong, so count from `syncedAt`
     const [now, setNow] = useState(syncedAt)
     useEffect(() => {
          const offset = syncedAt - Date.now()
          const timer = setInterval(() => setNow(Date.now() + offset), 1000)
          return () => clearInterval(timer)
     }, [syncedAt])

     // Browsers only play sound after a tap: the first tap anywhere unlocks it
     const audio = useRef<AudioContext | null>(null)
     useEffect(() => {
          const unlock = () => {
               audio.current ??= new AudioContext()
               void audio.current.resume()
          }
          document.addEventListener('pointerdown', unlock, { once: true })
          return () => document.removeEventListener('pointerdown', unlock)
     }, [])

     // New tickets → a chime and a message (not on the first load)
     const seen = useRef<Set<number> | null>(null)
     useEffect(() => {
          const fresh = tickets.filter((t) => t.status === 'pending' && !seen.current?.has(t.id))
          if (seen.current && fresh.length) {
               if (sound && audio.current) chime(audio.current)
               for (const t of fresh) {
                    toast.info(
                         t.takeaway
                              ? [
                                     interpolate(t.eatIn ? copy.newDining : copy.newTakeaway, {
                                          number: t.short,
                                     }),
                                     t.guestTag,
                                ]
                                     .filter(Boolean)
                                     .join(' · ')
                              : interpolate(copy.newTicket, { table: t.table }),
                    )
               }
          }
          seen.current = new Set([...(seen.current ?? []), ...tickets.map((t) => t.id)])
     }, [tickets, sound, copy])

     const step = (ticket: KitchenTicket, to: KitchenTarget, close?: () => void) =>
          startTransition(async () => {
               const result = await kitchenStep({ id: ticket.id, to })
               if (!result.ok) toast.error(m.errors[result.error])
               close?.()
          })

     const toggleSound = () => {
          const next = !sound
          setSound(next)
          if (next) {
               audio.current ??= new AudioContext()
               chime(audio.current)
          }
     }

     const synced = Math.max(0, Math.round((now - syncedAt) / 1000))
     const onBoard = tickets.map((t) => t.id)

     return (
          <main className="flex min-h-dvh flex-col bg-kds text-white">
               <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-white/10 px-4 py-3">
                    <Link
                         href={back.href}
                         className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-white/10 px-3 text-sm font-semibold hover:bg-white/15"
                    >
                         <ArrowLeft aria-hidden className="size-4" />
                         {back.label}
                    </Link>
                    <h1 className="text-lg font-bold">
                         {copy.title}
                         <span className="font-medium text-white/60">
                              {' · '}
                              {interpolate(copy.branch, { org: organization, branch })}
                         </span>
                    </h1>
                    <p className="inline-flex items-center gap-1.5 rounded-full bg-success/15 px-3 py-1 text-xs font-semibold text-success">
                         <span aria-hidden className="size-2 rounded-full bg-success" />
                         {interpolate(copy.live, { seconds: n(synced) })}
                    </p>
                    <div className="ml-auto flex items-center gap-3">
                         <button
                              type="button"
                              aria-pressed={sound}
                              onClick={toggleSound}
                              className="inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-xl bg-white/10 px-3 text-sm font-semibold hover:bg-white/15"
                         >
                              {sound ? (
                                   <Volume2 aria-hidden className="size-4" />
                              ) : (
                                   <VolumeX aria-hidden className="size-4 text-white/60" />
                              )}
                              {sound ? copy.sound.on : copy.sound.off}
                         </button>
                         <p className="text-2xl font-bold">
                              <RestaurantClock initial={syncedAt} locale={locale} />
                         </p>
                    </div>
               </header>

               <div className="grid flex-1 snap-x snap-mandatory auto-cols-[88%] grid-flow-col gap-3 overflow-x-auto p-3 sm:auto-cols-[60%] lg:grid-flow-row lg:grid-cols-3 lg:overflow-visible">
                    {KITCHEN_COLUMNS.map((column) => {
                         const list = tickets.filter((t) => columnOf(t.status) === column)
                         return (
                              <section
                                   key={column}
                                   aria-labelledby={`kitchen-${column}`}
                                   className="flex min-h-0 snap-start flex-col rounded-2xl bg-white/[0.04]"
                              >
                                   <h2
                                        id={`kitchen-${column}`}
                                        className="flex items-center gap-2 px-4 pt-3 pb-2 font-semibold"
                                   >
                                        <span
                                             aria-hidden
                                             className={cn(
                                                  'size-2.5 rounded-full',
                                                  TONE[column].dot,
                                             )}
                                        />
                                        {copy.columns[column]}
                                        <span className="ml-auto rounded-full bg-white/10 px-2.5 py-0.5 text-sm tabular-nums">
                                             {n(list.length)}
                                        </span>
                                   </h2>
                                   {list.length ? (
                                        <ul className="flex-1 space-y-3 overflow-y-auto px-3 pb-3">
                                             {list.map((ticket) => (
                                                  <li key={ticket.id}>
                                                       <TicketCard
                                                            ticket={ticket}
                                                            column={column}
                                                            now={now}
                                                            done={done}
                                                            onToggle={(key) =>
                                                                 toggleDone(key, onBoard)
                                                            }
                                                            onStep={(to, close) =>
                                                                 step(ticket, to, close)
                                                            }
                                                            pending={pending}
                                                       />
                                                  </li>
                                             ))}
                                        </ul>
                                   ) : (
                                        <p className="px-4 pt-2 pb-6 text-sm text-white/50">
                                             {copy.empty[column]}
                                        </p>
                                   )}
                              </section>
                         )
                    })}
               </div>
               <p className="px-4 pb-3 text-xs text-white/50">{copy.itemDoneHint}</p>
          </main>
     )
}
