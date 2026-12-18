'use client'

import { ClipboardCheck, ClipboardList, Eye, X } from 'lucide-react'
import Link from 'next/link'
import { useState, useTransition } from 'react'
import { Button } from 'react-aria-components'

import { useTranslations } from '@/i18n/client'
import { TokScanList, TokScanTable, type TableColumn } from '@/shared/components/tok-scan-table'
import { TokScanConfirmModal } from '@/shared/components/tok-scan-modal'
import { toast } from '@/shared/components/toast'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formatDateTime, interpolate, localizeDigits } from '@/shared/i18n/format'
import { listHref } from '@/shared/lib/list-query'
import { cn } from '@/shared/lib/utils'

import type { StocktakeRow, StocktakesData } from '../../types/stocktake'
import { STOCKTAKE_TABS, type StocktakeQuery, type StocktakeTab } from '../query'
import { dropStocktake } from '../stocktake/actions'
import {
     CompleteModal,
     CountModal,
     signedMoney,
     StartStocktakeModal,
     StocktakeDetailsModal,
} from '../stocktake/form'

const IN_TAB: Record<StocktakeTab, (s: StocktakeRow) => boolean> = {
     all: () => true,
     counting: (s) => s.status === 'counting',
     completed: (s) => s.status === 'completed',
     cancelled: (s) => s.status === 'cancelled',
}

type Open = { kind: 'count' | 'complete' | 'view'; id: number } | null

/**
 * The Stocktakes tab (Module 17 spec §3.7, §6) in the shared tok-scan list: New count, tabs All /
 * Counting / Completed / Cancelled with counts, search by number, location or note; per row the
 * location, when, how far the count is (or what it changed), the value of the difference, status,
 * and Count · Complete · Cancel (still counting) or View (completed). Totals: the counts shown and
 * the value of what the completed ones found.
 */
export function StocktakesWorkspace({
     stocktakes,
     locations,
     items,
     groups,
     onHand,
     query,
     canEdit,
}: StocktakesData & { query: StocktakeQuery; canEdit: boolean }) {
     const { m, locale } = useTranslations('inventoryStocktakes')
     const common = useTranslations('common').m
     const [starting, setStarting] = useState(false)
     const [open, setOpen] = useState<Open>(null)
     const [pending, startTransition] = useTransition()
     const locationName = (id: number) => locations.find((l) => l.id === id)?.name ?? '—'
     const ready = items.length > 0 && locations.some((l) => !l.archived)
     const counting = new Set(
          stocktakes.filter((s) => s.status === 'counting').map((s) => s.location),
     )
     const canStart = locations.some((l) => !l.archived && !counting.has(l.id))
     const search = query.q.toLowerCase()
     const rows = stocktakes.filter(
          (s) =>
               IN_TAB[query.tab](s) &&
               (!search ||
                    [s.number, s.note, locationName(s.location)].some((v) =>
                         v?.toLowerCase().includes(search),
                    )),
     )
     const chosen = open ? stocktakes.find((s) => s.id === open.id) : undefined

     const status = (s: StocktakeRow) => (
          <span
               className={cn(
                    'rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap',
                    s.status === 'completed' && 'bg-brand-50 text-brand-800',
                    s.status === 'counting' && 'bg-saffron-50 text-ink-2',
                    s.status === 'cancelled' && 'bg-paper text-ink-3',
               )}
          >
               {m.status[s.status]}
          </span>
     )

     const progress = (s: StocktakeRow) => {
          const counted = s.lines.filter((l) => l.counted !== null).length
          if (s.status === 'completed') {
               const changed = s.lines.filter((l) => l.difference !== null && l.difference !== 0)
               return changed.length
                    ? interpolate(m.changed, { count: localizeDigits(changed.length, locale) })
                    : m.allMatched
          }
          return interpolate(m.progress, {
               counted: localizeDigits(counted, locale),
               total: localizeDigits(s.lines.length, locale),
          })
     }

     const iconButton =
          'flex size-8 cursor-pointer items-center justify-center rounded-lg text-ink-3 outline-none hover:bg-paper hover:text-ink data-focus-visible:ring-3 data-focus-visible:ring-brand-300'

     const actions = (s: StocktakeRow) => {
          if (s.status === 'completed')
               return (
                    <button
                         type="button"
                         onClick={() => setOpen({ kind: 'view', id: s.id })}
                         aria-label={[m.viewButton, s.number].join(' · ')}
                         className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line px-3 text-sm font-semibold text-ink hover:bg-paper"
                    >
                         <Eye aria-hidden className="size-4" />
                         {m.viewButton}
                    </button>
               )
          if (s.status !== 'counting' || !canEdit) return null
          return (
               <div className="flex items-center justify-end gap-1.5">
                    <button
                         type="button"
                         onClick={() => setOpen({ kind: 'count', id: s.id })}
                         aria-label={[m.countButton, s.number].join(' · ')}
                         className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line px-3 text-sm font-semibold text-ink hover:bg-paper"
                    >
                         <ClipboardList aria-hidden className="size-4" />
                         {m.countButton}
                    </button>
                    <button
                         type="button"
                         onClick={() => setOpen({ kind: 'complete', id: s.id })}
                         aria-label={[m.completeButton, s.number].join(' · ')}
                         className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-700 px-3 text-sm font-semibold text-white hover:bg-brand-800"
                    >
                         <ClipboardCheck aria-hidden className="size-4" />
                         {m.completeButton}
                    </button>
                    <TokScanConfirmModal
                         title={interpolate(m.cancelTitle, { number: s.number })}
                         description={m.cancelBody}
                         trigger={
                              <Button
                                   aria-label={[m.cancelButton, s.number].join(' · ')}
                                   className={iconButton}
                              >
                                   <X aria-hidden className="size-4" />
                              </Button>
                         }
                         actions={(close) => (
                              <>
                                   <button
                                        type="button"
                                        onClick={close}
                                        className="h-11 rounded-xl border border-line px-5 text-sm font-semibold text-ink hover:bg-paper"
                                   >
                                        {common.actions.cancel}
                                   </button>
                                   <button
                                        type="button"
                                        disabled={pending}
                                        onClick={() =>
                                             startTransition(async () => {
                                                  const result = await dropStocktake(s.id)
                                                  if (result.ok) toast.success(m.cancelled)
                                                  else toast.error(m.errors.notFound)
                                                  close()
                                             })
                                        }
                                        className="h-11 rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-60"
                                   >
                                        {m.cancelButton}
                                   </button>
                              </>
                         )}
                    />
               </div>
          )
     }

     const columns: TableColumn<StocktakeRow>[] = [
          {
               id: 'number',
               header: m.columns.number,
               cell: (s) => (
                    <span>
                         <span className="font-semibold whitespace-nowrap text-ink">
                              {s.number}
                         </span>
                         {s.note && <span className="block text-xs text-ink-3">{s.note}</span>}
                    </span>
               ),
          },
          {
               id: 'location',
               header: m.columns.location,
               className: 'text-ink-2',
               cell: (s) => locationName(s.location),
          },
          {
               id: 'started',
               header: m.columns.started,
               className: 'whitespace-nowrap text-ink-3',
               cell: (s) => formatDateTime(s.startedAt, locale),
          },
          {
               id: 'progress',
               header: m.columns.progress,
               className: 'tabular text-ink-2',
               cell: progress,
          },
          {
               id: 'value',
               header: m.columns.value,
               align: 'right',
               cell: (s) =>
                    s.status === 'completed' && s.value !== null ? (
                         <span
                              className={cn(
                                   'tabular font-semibold',
                                   s.value < 0 ? 'text-error' : 'text-ink',
                              )}
                         >
                              {signedMoney(s.value)}
                         </span>
                    ) : (
                         <span className="text-ink-3">—</span>
                    ),
          },
          { id: 'status', header: m.columns.status, cell: status },
          {
               id: 'by',
               header: m.columns.by,
               className: 'text-ink-3',
               cell: (s) => (
                    <span>
                         {s.by}
                         {s.completedBy && s.completedBy !== s.by && (
                              <span className="block text-xs">→ {s.completedBy}</span>
                         )}
                    </span>
               ),
          },
          {
               id: 'actions',
               header: m.columns.actions,
               srOnlyHeader: true,
               align: 'right',
               cell: actions,
          },
     ]

     const found = rows.reduce((sum, s) => sum + (s.status === 'completed' ? (s.value ?? 0) : 0), 0)

     return (
          <div className="space-y-4">
               <div className="flex flex-wrap items-center gap-3">
                    <p className="min-w-0 flex-1 text-sm text-ink-2">{m.intro}</p>
                    {canEdit && ready && canStart && (
                         <button
                              type="button"
                              onClick={() => setStarting(true)}
                              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800"
                         >
                              <ClipboardList aria-hidden className="size-4" />
                              {m.newButton}
                         </button>
                    )}
               </div>

               {!ready && (
                    <p className="rounded-2xl bg-saffron-50 px-4 py-3 text-sm text-ink">
                         {m.notReady}{' '}
                         <Link
                              href={APP_ROUTES.stockItems}
                              className="font-semibold text-brand-700 underline"
                         >
                              {m.addItems}
                         </Link>
                         {' · '}
                         <Link
                              href={APP_ROUTES.stockLocations}
                              className="font-semibold text-brand-700 underline"
                         >
                              {m.addLocations}
                         </Link>
                    </p>
               )}

               <TokScanList
                    tabs={{
                         label: m.tabsLabel,
                         active: query.tab,
                         items: STOCKTAKE_TABS.map((tab) => ({
                              id: tab,
                              label: m.tabs[tab],
                              count: localizeDigits(stocktakes.filter(IN_TAB[tab]).length, locale),
                              href: listHref(APP_ROUTES.inventoryStocktakes, { tab, q: query.q }),
                         })),
                    }}
                    search={{
                         action: APP_ROUTES.inventoryStocktakes,
                         placeholder: m.searchPlaceholder,
                         defaultValue: query.q,
                         name: 'q',
                         keep: { tab: query.tab === 'all' ? undefined : query.tab },
                    }}
               >
                    <TokScanTable
                         columns={columns}
                         rows={rows}
                         rowKey={(s) => s.id}
                         empty={query.q || query.tab !== 'all' ? m.noMatch : m.empty}
                         caption={m.meta.title}
                         totals={{
                              number: interpolate(m.total, {
                                   count: localizeDigits(rows.length, locale),
                              }),
                              value: (
                                   <span
                                        className={cn(
                                             'tabular font-semibold',
                                             found < 0 ? 'text-error' : 'text-ink',
                                        )}
                                   >
                                        {signedMoney(found)}
                                   </span>
                              ),
                         }}
                    />
               </TokScanList>

               {starting && (
                    <StartStocktakeModal
                         locations={locations}
                         counting={counting}
                         onClose={() => setStarting(false)}
                    />
               )}
               {open && chosen && open.kind === 'count' && (
                    <CountModal
                         key={chosen.id}
                         stocktake={chosen}
                         items={items}
                         groups={groups}
                         location={locationName(chosen.location)}
                         onClose={() => setOpen(null)}
                    />
               )}
               {open && chosen && open.kind === 'complete' && (
                    <CompleteModal
                         key={chosen.id}
                         stocktake={chosen}
                         items={items}
                         onHand={onHand}
                         location={locationName(chosen.location)}
                         onClose={() => setOpen(null)}
                    />
               )}
               {open && chosen && open.kind === 'view' && (
                    <StocktakeDetailsModal
                         key={chosen.id}
                         stocktake={chosen}
                         items={items}
                         location={locationName(chosen.location)}
                         onClose={() => setOpen(null)}
                    />
               )}
          </div>
     )
}
