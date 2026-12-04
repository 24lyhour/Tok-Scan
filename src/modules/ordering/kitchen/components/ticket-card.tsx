'use client'

import { Bell, Check, X } from 'lucide-react'
import { Button } from 'react-aria-components'

import { useTranslations } from '@/i18n/client'
import { TokScanConfirmModal } from '@/shared/components/tok-scan-modal'
import { interpolate, localizeDigits, plural } from '@/shared/i18n/format'
import { cn } from '@/shared/lib/utils'

import { isOverdue, type KitchenColumn, type KitchenTarget, ticketClock } from '../../logic/kitchen'
import type { KitchenTicket } from '../data'
import { lineKey } from './device-store'
import { BUTTON, NOTE, TONE } from './kitchen-ui'

/** A new ticket pulses this long after it was placed */
const FRESH_MS = 20_000

/**
 * One ticket: the table (biggest text), "#0158 · 3 items · QR", the timer (OVERDUE in red), the
 * dishes (tap = ticked off), notes in amber, and the column's buttons.
 */
export function TicketCard({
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
     const overdue = isOverdue(column, age)
     const fresh = column === 'new' && age < FRESH_MS

     return (
          <article
               aria-label={
                    ticket.takeaway
                         ? [
                                interpolate(
                                     ticket.eatIn ? copy.ticketDining : copy.ticketTakeaway,
                                     { number: ticket.short },
                                ),
                                ticket.guestTag,
                           ]
                                .filter(Boolean)
                                .join(' · ')
                         : interpolate(copy.ticketLabel, {
                                number: ticket.short,
                                table: ticket.table,
                           })
               }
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
                              'rounded-lg px-3 py-1 leading-none font-black',
                              ticket.takeaway ? 'py-2 text-lg' : 'text-3xl',
                              TONE[column].tag,
                         )}
                    >
                         {ticket.takeaway
                              ? ticket.eatIn
                                   ? m.staff.dining
                                   : m.staff.takeaway
                              : ticket.table}
                    </span>
                    <span className="min-w-0 flex-1 text-sm text-white/70">
                         {/* No table: who it is for, so it reaches the right guest */}
                         {ticket.guestTag && (
                              <span className="block truncate text-base font-bold text-white">
                                   {ticket.guestTag}
                              </span>
                         )}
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
                              time: n(ticketClock(age)),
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
