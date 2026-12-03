'use client'

import { ArrowLeft, Bell, Check, Volume2, VolumeX, X } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useRef, useState, useTransition } from 'react'
import { Button } from 'react-aria-components'

import { useTranslations } from '@/i18n/client'
import { RestaurantClock } from '@/shared/components/restaurant-clock'
import { toast } from '@/shared/components/toast'
import { TokScanConfirmModal } from '@/shared/components/tok-scan-modal'
import { interpolate, localizeDigits, plural } from '@/shared/i18n/format'
import { cn } from '@/shared/lib/utils'

import {
     columnOf,
     KITCHEN_COLUMNS,
     type KitchenColumn,
     type KitchenTarget,
} from '../../logic/kitchen'
import { LATE_AFTER_MINUTES } from '../../logic/urgency'
import type { StaffOrder } from '../../orders/data'
import { kitchenStep } from '../actions'
import { lineKey, useDoneLines, useSound } from './device-store'

/** A ticket: the order + its table's label */
export type KitchenTicket = StaffOrder & { table: string }

/** A new ticket pulses this long after it was placed */
const FRESH_MS = 20_000

/** Per column: the dot, the ticket's top rule and the table tag (never white text on saffron) */
const TONE: Record<KitchenColumn, { dot: string; rule: string; tag: string }> = {
     new: { dot: 'bg-saffron-500', rule: 'border-saffron-500', tag: 'bg-saffron-500 text-ink' },
     preparing: { dot: 'bg-progress', rule: 'border-progress', tag: 'bg-progress text-white' },
     ready: { dot: 'bg-kds-ready', rule: 'border-kds-ready', tag: 'bg-kds-ready text-white' },
}

/** Notes and allergies: amber bars (guide p.13) */
const NOTE =
     'mt-1 block rounded-md border-l-4 border-saffron-500 bg-saffron-500/15 px-2 py-1 text-sm font-semibold text-saffron-300'

/** Big, glove-friendly buttons (guide p.3 / p.28: 52–56 px) */
const BUTTON =
     'inline-flex h-14 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 text-base font-bold text-white outline-none focus-visible:ring-4 focus-visible:ring-white/60 data-focus-visible:ring-4 data-focus-visible:ring-white/60 disabled:cursor-default disabled:opacity-50'

/** "0:42", "18:20", "1:05:09" */
function clockText(ms: number): string {
     const total = Math.max(0, Math.floor(ms / 1000))
     const h = Math.floor(total / 3600)
     const m = Math.floor((total % 3600) / 60)
     const s = String(total % 60).padStart(2, '0')
     return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`
}

/** Two short tones — loud enough for a kitchen, no sound file to load */
function chime(audio: AudioContext) {
     void audio.resume()
     for (const [i, frequency] of [880, 1320].entries()) {
          const at = audio.currentTime + i * 0.18
          const osc = audio.createOscillator()
          const gain = audio.createGain()
          osc.frequency.value = frequency
          gain.gain.setValueAtTime(0.0001, at)
          gain.gain.exponentialRampToValueAtTime(0.4, at + 0.02)
          gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.16)
          osc.connect(gain).connect(audio.destination)
          osc.start(at)
          osc.stop(at + 0.17)
     }
}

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
               for (const t of fresh) toast.info(interpolate(copy.newTicket, { table: t.table }))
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

/**
 * One ticket: the table (biggest text), "#0158 · 3 items · QR", the timer (OVERDUE in red), the
 * dishes (tap = ticked off), notes in amber, and the column's buttons.
 */
function TicketCard({
     ticket,
     column,
     now,
     done,
     onToggle,
     onStep,
     pending,
}: {
     ticket: KitchenTicket
     column: KitchenColumn
     now: number
     done: Set<string>
     onToggle: (key: string) => void
     onStep: (to: KitchenTarget, close?: () => void) => void
     pending: boolean
}) {
     const { m, locale } = useTranslations('ordering')
     const copy = m.kitchen
     const n = (value: string | number) => localizeDigits(value, locale)
     const age = now - new Date(ticket.placedAt).getTime()
     const overdue = column !== 'ready' && age >= LATE_AFTER_MINUTES * 60_000
     const fresh = column === 'new' && age < FRESH_MS

     return (
          <article
               aria-label={interpolate(copy.ticketLabel, {
                    number: ticket.short,
                    table: ticket.table,
               })}
               className={cn(
                    'overflow-hidden rounded-xl border-t-4 bg-white/[0.07]',
                    TONE[column].rule,
                    overdue && 'ring-3 ring-error',
                    fresh && 'ring-3 ring-saffron-500 motion-safe:animate-pulse',
               )}
          >
               <header className="flex items-start gap-3 px-3 pt-3">
                    <span
                         className={cn(
                              'rounded-lg px-3 py-1 text-3xl leading-none font-black',
                              TONE[column].tag,
                         )}
                    >
                         {ticket.table}
                    </span>
                    <span className="min-w-0 flex-1 text-sm text-white/70">
                         {interpolate(copy.ticket, {
                              number: ticket.short,
                              items: plural(locale, ticket.itemCount, m.staff.items),
                              source: copy.source[ticket.source],
                         })}
                    </span>
                    <span
                         className={cn(
                              'shrink-0 rounded-md px-2 py-0.5 text-sm font-semibold tabular-nums',
                              overdue ? 'bg-error/20 text-error' : 'text-white/70',
                         )}
                    >
                         {interpolate(overdue ? copy.overdue : copy.elapsed, {
                              time: n(clockText(age)),
                         })}
                    </span>
               </header>

               <ul className="mt-2 px-1.5">
                    {ticket.items.map((item, i) => {
                         const key = lineKey(ticket.id, i)
                         // Ready: every dish is done
                         const isDone = column === 'ready' || done.has(key)
                         const name = `${n(item.quantity)}× ${item.name}`
                         return (
                              <li key={key}>
                                   <button
                                        type="button"
                                        aria-pressed={isDone}
                                        aria-label={interpolate(copy.itemDone, { name })}
                                        disabled={column === 'ready'}
                                        onClick={() => onToggle(key)}
                                        className="flex min-h-12 w-full cursor-pointer items-start gap-2 rounded-lg px-1.5 py-1.5 text-left hover:bg-white/5 disabled:cursor-default disabled:hover:bg-transparent"
                                   >
                                        <span className="min-w-0 flex-1">
                                             <span
                                                  className={cn(
                                                       'block text-lg font-semibold',
                                                       isDone && 'text-white/40 line-through',
                                                  )}
                                             >
                                                  {name}
                                             </span>
                                             {item.options.length > 0 && (
                                                  <span className="block text-sm text-white/60">
                                                       {item.options.join(' · ')}
                                                  </span>
                                             )}
                                             {item.note && (
                                                  <span className={NOTE}>{item.note}</span>
                                             )}
                                        </span>
                                        {isDone && (
                                             <Check
                                                  aria-hidden
                                                  className="mt-1 size-5 shrink-0 text-success"
                                             />
                                        )}
                                   </button>
                              </li>
                         )
                    })}
               </ul>

               {ticket.note && (
                    <p className={cn(NOTE, 'mx-3')}>
                         <span className="sr-only">{copy.orderNote}: </span>
                         {ticket.note}
                    </p>
               )}

               <div className="flex gap-2 p-3">
                    {column === 'new' && (
                         <>
                              <TokScanConfirmModal
                                   title={interpolate(copy.rejectTitle, { number: ticket.short })}
                                   description={copy.rejectBody}
                                   trigger={
                                        <Button
                                             isDisabled={pending}
                                             className={cn(BUTTON, 'bg-error/80 hover:bg-error')}
                                        >
                                             <X aria-hidden className="size-5" />
                                             {copy.reject}
                                        </Button>
                                   }
                                   actions={(close) => (
                                        <>
                                             <button
                                                  type="button"
                                                  onClick={close}
                                                  className="h-11 rounded-xl border border-line px-5 text-sm font-semibold text-ink hover:bg-paper"
                                             >
                                                  {copy.keep}
                                             </button>
                                             <button
                                                  type="button"
                                                  disabled={pending}
                                                  onClick={() => onStep('cancelled', close)}
                                                  className="h-11 rounded-xl bg-error px-5 text-sm font-semibold text-white hover:bg-error/90 disabled:opacity-60"
                                             >
                                                  {copy.reject}
                                             </button>
                                        </>
                                   )}
                              />
                              <button
                                   type="button"
                                   disabled={pending}
                                   onClick={() => onStep('preparing')}
                                   className={cn(BUTTON, 'bg-success hover:bg-success/90')}
                              >
                                   <Check aria-hidden className="size-5" />
                                   {copy.accept}
                              </button>
                         </>
                    )}
                    {column === 'preparing' && (
                         <button
                              type="button"
                              disabled={pending}
                              onClick={() => onStep('ready')}
                              className={cn(BUTTON, 'bg-kds-ready hover:bg-kds-ready/90')}
                         >
                              <Bell aria-hidden className="size-5" />
                              {copy.ready}
                         </button>
                    )}
                    {column === 'ready' && (
                         <button
                              type="button"
                              disabled={pending}
                              onClick={() => onStep('served')}
                              className={cn(BUTTON, 'bg-brand-500 hover:bg-brand-600')}
                         >
                              <Check aria-hidden className="size-5" />
                              {copy.served}
                         </button>
                    )}
               </div>
          </article>
     )
}
