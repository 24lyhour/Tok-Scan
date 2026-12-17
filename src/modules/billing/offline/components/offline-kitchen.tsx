'use client'

import { ArrowRight } from 'lucide-react'

import { useTranslations } from '@/i18n/client'
import { Note } from '@/shared/components/ui/note'
import { formatTime } from '@/shared/i18n/format'
import { pickText } from '@/shared/i18n/translated-text'
import { clockAtRestaurant } from '@/shared/lib/time'

import type {
     OfflineKitchen,
     OfflineKitchenStatus,
     OfflineSaleLine,
} from '../../logic/offline-sale'
import type { OfflineQueue } from '../store'
import { saleForWho, tableName } from './print-jobs'

/** One order in the kitchen: a sale, or a table's round */
export type KitchenCard = {
     key: string
     title: string
     ref: string
     at: string
     lines: OfflineSaleLine[]
     note: string
     kitchen: OfflineKitchen
     /** Which one it is, to save its next step */
     target: { sale: string } | { tab: string; round: string }
}

const COLUMNS = ['pending', 'preparing', 'ready'] as const satisfies OfflineKitchenStatus[]

/**
 * Kitchen tab of the offline register (decided 2026-12-17: the Kitchen Display can't get orders
 * with no internet): the orders made offline still in the kitchen, in three columns — New,
 * Preparing, Ready — oldest first, each with its next step (Start, Ready, Served). Once the
 * internet is back they are sent where they got to, and the Kitchen Display carries on.
 */
export function OfflineKitchenBoard({
     queue,
     onNext,
}: {
     queue: OfflineQueue
     onNext: (card: KitchenCard) => void
}) {
     const { m, locale } = useTranslations('billing')
     const copy = m.offline
     const time = (iso: string) => formatTime(clockAtRestaurant(new Date(iso)).time, locale)
     const cards: KitchenCard[] = [
          ...queue.sales.flatMap((sale) =>
               sale.kitchen && sale.kitchen.status !== 'served'
                    ? [
                           {
                                key: sale.id,
                                title: saleForWho(sale, m),
                                ref: sale.receipt,
                                at: sale.at,
                                lines: sale.lines,
                                note: sale.note,
                                kitchen: sale.kitchen,
                                target: { sale: sale.id },
                           },
                      ]
                    : [],
          ),
          ...queue.tabs.flatMap((tab) =>
               tab.paid
                    ? []
                    : tab.rounds.flatMap((round, i) =>
                           round.kitchen && round.kitchen.status !== 'served'
                                ? [
                                       {
                                            key: round.id,
                                            title: tableName(tab.table.label, m),
                                            ref: `#${i + 1}`,
                                            at: round.at,
                                            lines: round.lines,
                                            note: round.note,
                                            kitchen: round.kitchen,
                                            target: { tab: tab.id, round: round.id },
                                       },
                                  ]
                                : [],
                      ),
          ),
     ].sort((a, b) => a.at.localeCompare(b.at))

     if (!cards.length) return <Note className="max-w-xl">{copy.kitchenEmpty}</Note>

     return (
          <div data-testid="offline-kitchen" className="grid gap-4 lg:grid-cols-3">
               {COLUMNS.map((status) => {
                    const inColumn = cards.filter((c) => c.kitchen.status === status)
                    return (
                         <section key={status} aria-label={copy.kitchenStatus[status]}>
                              <h2 className="mb-2 text-sm font-bold text-ink">
                                   {copy.kitchenStatus[status]}{' '}
                                   <span className="tabular text-ink-2">{inColumn.length}</span>
                              </h2>
                              <ul className="space-y-2">
                                   {inColumn.map((card) => (
                                        <li
                                             key={card.key}
                                             data-kitchen={status}
                                             className="rounded-2xl border border-line bg-white p-3"
                                        >
                                             <p className="flex items-baseline justify-between gap-2">
                                                  <span className="font-semibold text-ink">
                                                       {card.title}
                                                  </span>
                                                  <span className="tabular text-sm text-ink-2">
                                                       {card.ref} · {time(card.at)}
                                                  </span>
                                             </p>
                                             <ul className="mt-2 space-y-1 text-sm text-ink">
                                                  {card.lines.map((line, i) => (
                                                       <li key={i}>
                                                            <span className="tabular font-semibold">
                                                                 {line.quantity}×
                                                            </span>{' '}
                                                            {pickText(line.name, locale)}
                                                            {line.options.length > 0 && (
                                                                 <span className="block pl-6 text-ink-2">
                                                                      {line.options
                                                                           .map((o) =>
                                                                                pickText(
                                                                                     o.choice,
                                                                                     locale,
                                                                                ),
                                                                           )
                                                                           .join(', ')}
                                                                 </span>
                                                            )}
                                                            {line.note && (
                                                                 <span className="block pl-6 text-ink-2 italic">
                                                                      {line.note}
                                                                 </span>
                                                            )}
                                                       </li>
                                                  ))}
                                             </ul>
                                             {card.note && (
                                                  <p className="mt-2 rounded-lg bg-saffron-50 px-2 py-1 text-sm text-ink">
                                                       {card.note}
                                                  </p>
                                             )}
                                             <button
                                                  type="button"
                                                  onClick={() => onNext(card)}
                                                  className="mt-3 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-brand-700 px-3 text-sm font-semibold text-white hover:bg-brand-800"
                                             >
                                                  {copy.kitchenNext[status]}
                                                  <ArrowRight aria-hidden className="size-4" />
                                             </button>
                                        </li>
                                   ))}
                              </ul>
                         </section>
                    )
               })}
          </div>
     )
}
