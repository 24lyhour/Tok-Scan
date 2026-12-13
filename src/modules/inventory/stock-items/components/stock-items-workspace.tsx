'use client'

import { Archive, Pencil, Plus } from 'lucide-react'
import { useState, useTransition } from 'react'
import { Button } from 'react-aria-components'

import { useTranslations } from '@/i18n/client'
import { OutletScope } from '@/shared/components/outlet-scope'
import { TokScanList, TokScanTable, type TableColumn } from '@/shared/components/tok-scan-table'
import { TokScanConfirmModal } from '@/shared/components/tok-scan-modal'
import { toast } from '@/shared/components/toast'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formatMoney, interpolate, localizeDigits } from '@/shared/i18n/format'
import { pickText } from '@/shared/i18n/translated-text'
import { listHref } from '@/shared/lib/list-query'

import type { StockGroupOption } from '../../types/stock-group'
import type { StockItemRow } from '../../types/stock-item'
import { NO_GROUP_TAB, type StockItemsQuery } from '../query'
import { archiveStockItem } from '../stock-item/actions'
import { StockItemFormModal } from '../stock-item/form'

const number = (v: number) => v.toLocaleString('en-US', { maximumFractionDigits: 3 })

/**
 * The Items tab (Module 17 spec §6) in the shared tok-scan list: tabs by group with counts, search
 * (name in any language, code), the unit, how it is bought, its cost and when it is low. The owner
 * adds, edits and archives.
 */
export function StockItemsWorkspace({
     rows,
     groups,
     query,
     canEdit,
     outlets,
     outlet,
     everywhere,
}: {
     rows: StockItemRow[]
     /** The restaurant's own groups, in their order */
     groups: StockGroupOption[]
     query: StockItemsQuery
     canEdit: boolean
     /** Every outlet of the restaurant (Available in shows with 2 or more) */
     outlets: { id: number; name: string }[]
     /** The outlet the owner works in */
     outlet: { id: number; name: string }
     /** Every outlet's items (?outlets=all), not only this outlet's */
     everywhere: boolean
}) {
     const { m, locale } = useTranslations('inventoryStockItems')
     const common = useTranslations('common').m
     const [adding, setAdding] = useState(false)
     const [editing, setEditing] = useState<StockItemRow | null>(null)
     const [pending, startTransition] = useTransition()
     const money = (v: number) => formatMoney(v, 'USD', { cents: true })
     const search = query.q.toLowerCase()
     const groupName = new Map(groups.map((g) => [g.id, pickText(g.name, locale)]))
     /** Links keep "All outlets" */
     const scoped = (href: string) =>
          everywhere ? `${href}${href.includes('?') ? '&' : '?'}outlets=all` : href
     /** Is this row in this tab? */
     const inTab = (r: StockItemRow, tab: string) =>
          tab === 'all' || (tab === NO_GROUP_TAB ? r.group === null : String(r.group) === tab)
     const shown = rows.filter(
          (r) =>
               inTab(r, query.tab) &&
               (!search ||
                    [r.name.en, r.name.km, r.name.zh, r.sku].some((v) =>
                         v?.toLowerCase().includes(search),
                    )),
     )

     const columns: TableColumn<StockItemRow>[] = [
          {
               id: 'name',
               header: m.columns.name,
               cell: (r) => (
                    <span className="min-w-0">
                         <span className="flex items-center gap-1.5 font-semibold text-ink">
                              <span className="truncate">{pickText(r.name, locale)}</span>
                              {everywhere &&
                                   outlets.length > 1 &&
                                   !r.outlets.includes(outlet.id) && (
                                        <span className="shrink-0 rounded-full bg-paper px-1.5 py-0.5 text-[0.6875rem] font-semibold text-ink-3">
                                             {interpolate(m.outletScope.notAt, {
                                                  outlet: outlet.name,
                                             })}
                                        </span>
                                   )}
                         </span>
                         <span className="block truncate text-xs text-ink-3">
                              {[r.name.km, r.name.zh, r.sku].filter(Boolean).join(' · ')}
                         </span>
                    </span>
               ),
          },
          {
               id: 'group',
               header: m.columns.group,
               className: 'text-ink-2',
               cell: (r) => (r.group !== null && groupName.get(r.group)) || m.list.noGroup,
          },
          {
               id: 'unit',
               header: m.columns.unit,
               className: 'text-ink-2',
               cell: (r) => m.units[r.baseUnit],
          },
          {
               id: 'buy',
               header: m.columns.buy,
               className: 'text-ink-2',
               cell: (r) =>
                    r.buyUnit
                         ? `${r.buyUnit} (${number(r.buyFactor)} ${m.units[r.baseUnit]})`
                         : '—',
          },
          {
               id: 'cost',
               header: m.columns.cost,
               align: 'right',
               className: 'text-ink-2',
               cell: (r) =>
                    r.averageCost <= 0
                         ? m.list.noCost
                         : r.buyUnit
                           ? interpolate(m.list.costPerUnit, {
                                  cost: money(r.averageCost * r.buyFactor),
                                  unit: r.buyUnit,
                             })
                           : interpolate(m.list.costPerUnit, {
                                  cost: money(r.averageCost),
                                  unit: m.units[r.baseUnit],
                             }),
          },
          {
               id: 'low',
               header: m.columns.low,
               align: 'right',
               className: 'text-ink-2',
               cell: (r) =>
                    r.minLevel != null && r.minLevel > 0
                         ? `${number(r.minLevel)} ${m.units[r.baseUnit]}`
                         : '—',
          },
          ...(canEdit
               ? [
                      {
                           id: 'actions',
                           header: m.columns.actions,
                           srOnlyHeader: true,
                           align: 'right' as const,
                           className: 'w-24',
                           cell: (r: StockItemRow) => {
                                const name = pickText(r.name, locale)
                                return (
                                     <span className="flex justify-end gap-1">
                                          <button
                                               type="button"
                                               aria-label={[m.list.edit, name].join(' · ')}
                                               onClick={() => setEditing(r)}
                                               className="flex size-8 items-center justify-center rounded-lg text-ink-3 hover:bg-paper hover:text-ink"
                                          >
                                               <Pencil aria-hidden className="size-4" />
                                          </button>
                                          <TokScanConfirmModal
                                               title={interpolate(m.list.archiveTitle, { name })}
                                               description={m.list.archiveBody}
                                               trigger={
                                                    <Button
                                                         aria-label={[m.list.archive, name].join(
                                                              ' · ',
                                                         )}
                                                         className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-ink-3 outline-none hover:bg-paper hover:text-ink data-focus-visible:ring-3 data-focus-visible:ring-brand-300"
                                                    >
                                                         <Archive aria-hidden className="size-4" />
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
                                                                        const result =
                                                                             await archiveStockItem(
                                                                                  r.id,
                                                                             )
                                                                        if (result.ok)
                                                                             toast.success(
                                                                                  m.list.archived,
                                                                             )
                                                                        else
                                                                             toast.error(
                                                                                  m.errors[
                                                                                       result.error
                                                                                  ],
                                                                             )
                                                                        close()
                                                                   })
                                                              }
                                                              className="h-11 rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-60"
                                                         >
                                                              {m.list.archive}
                                                         </button>
                                                    </>
                                               )}
                                          />
                                     </span>
                                )
                           },
                      },
                 ]
               : []),
     ]

     return (
          <div className="space-y-4">
               <div className="flex flex-wrap items-center gap-3">
                    <p className="min-w-0 flex-1 text-sm text-ink-2">{m.intro}</p>
                    {canEdit && (
                         <button
                              type="button"
                              onClick={() => setAdding(true)}
                              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800"
                         >
                              <Plus aria-hidden className="size-4" />
                              {m.list.add}
                         </button>
                    )}
               </div>

               <OutletScope
                    outlets={outlets.length}
                    everywhere={everywhere}
                    hereHref={APP_ROUTES.stockItems}
                    allHref={`${APP_ROUTES.stockItems}?outlets=all`}
                    labels={{
                         label: m.outletScope.label,
                         here: interpolate(m.outletScope.here, { outlet: outlet.name }),
                         all: m.outletScope.all,
                    }}
               />
               <TokScanList
                    tabs={{
                         label: m.list.tabsLabel,
                         active: query.tab,
                         // Every item · each group (in its order) · items with no group (when any)
                         items: [
                              { id: 'all', label: m.list.all },
                              ...groups.map((g) => ({
                                   id: String(g.id),
                                   label: pickText(g.name, locale),
                              })),
                              { id: NO_GROUP_TAB, label: m.list.noGroup },
                         ]
                              .filter(
                                   (t) =>
                                        t.id !== NO_GROUP_TAB ||
                                        t.id === query.tab ||
                                        rows.some((r) => r.group === null),
                              )
                              .map(({ id: t, label }) => ({
                                   id: t,
                                   label,
                                   count: localizeDigits(
                                        rows.filter((r) => inTab(r, t)).length,
                                        locale,
                                   ),
                                   href: scoped(
                                        listHref(APP_ROUTES.stockItems, { tab: t, q: query.q }),
                                   ),
                              })),
                    }}
                    search={{
                         action: APP_ROUTES.stockItems,
                         placeholder: m.list.searchPlaceholder,
                         defaultValue: query.q,
                         name: 'q',
                         keep: {
                              tab: query.tab === 'all' ? undefined : query.tab,
                              outlets: everywhere ? 'all' : undefined,
                         },
                    }}
               >
                    <TokScanTable
                         columns={columns}
                         rows={shown}
                         rowKey={(r) => r.id}
                         empty={query.q || query.tab !== 'all' ? m.list.noMatch : m.list.empty}
                         caption={m.meta.title}
                    />
               </TokScanList>

               <StockItemFormModal
                    isOpen={adding}
                    onOpenChange={setAdding}
                    groups={groups}
                    outlets={outlets}
                    currentOutlet={outlet.id}
                    defaultGroup={
                         query.tab === 'all' || query.tab === NO_GROUP_TAB
                              ? null
                              : Number(query.tab)
                    }
               />
               {editing && (
                    <StockItemFormModal
                         key={editing.id}
                         item={editing}
                         groups={groups}
                         outlets={outlets}
                         currentOutlet={outlet.id}
                         isOpen
                         onOpenChange={(open) => !open && setEditing(null)}
                    />
               )}
          </div>
     )
}
