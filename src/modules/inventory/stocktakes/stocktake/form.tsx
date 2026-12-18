'use client'

import { Check, Search } from 'lucide-react'
import { useState, useTransition } from 'react'

import { useTranslations } from '@/i18n/client'
import { Field, inputClass, Select } from '@/shared/components/form'
import {
     ModalBody,
     ModalFooter,
     TokScanFormModal,
     TokScanModal,
} from '@/shared/components/tok-scan-modal'
import { toast } from '@/shared/components/toast'
import { formatDateTime, formatMoney, interpolate, localizeDigits } from '@/shared/i18n/format'
import type { Locale } from '@/shared/i18n/locales'
import { pickText } from '@/shared/i18n/translated-text'
import { usePersistedState } from '@/shared/lib/use-persisted-state'
import { cn } from '@/shared/lib/utils'
import { formValues } from '@/shared/lib/validation'

import { STOCKTAKE_LIMITS } from '../../collections/stocktakes/constants'
import { countDifferences, roundQty } from '../../logic/stock'
import type { StockGroupOption } from '../../types/stock-group'
import type { StockOnHand } from '../../types/stock'
import type { StocktakeItem, StocktakeLocation, StocktakeRow } from '../../types/stocktake'
import { validate } from '../../validation/stocktake.errors'
import {
     START_STOCKTAKE_FIELDS,
     STOCKTAKE_COUNT_LIST_FIELDS,
     STOCKTAKE_COUNTS_FIELDS,
     startStocktakeSchema,
     stocktakeCountsSchema,
} from '../../validation/stocktake.schema'
import { finishStocktake, saveCounts, saveNewStocktake } from './actions'

export const qty = (v: number) => v.toLocaleString('en-US', { maximumFractionDigits: 3 })
/** +2 / −1.5 (a real minus sign) */
export const signed = (v: number) => (v > 0 ? `+${qty(v)}` : v < 0 ? `−${qty(-v)}` : '0')
export const money = (v: number) => formatMoney(v, 'USD', { cents: true })
/** −$1.20 / +$3.00 */
export const signedMoney = (v: number) =>
     v < 0 ? `−${money(-v)}` : v > 0 ? `+${money(v)}` : money(0)

const BUTTON_SECONDARY =
     'h-11 rounded-xl border border-line px-5 text-sm font-semibold text-ink hover:bg-paper'
const BUTTON_PRIMARY =
     'h-11 rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-60'

/**
 * New count (spec §3.7): which location of this branch, and a note. A location already being
 * counted can't be picked (one open count per location). The standard form drawer.
 */
export function StartStocktakeModal({
     locations,
     counting,
     onClose,
}: {
     locations: StocktakeLocation[]
     /** Locations with a count still open */
     counting: ReadonlySet<number>
     onClose: () => void
}) {
     const { m } = useTranslations('inventoryStocktakes')
     const copy = m.start
     const active = locations.filter((l) => !l.archived)
     const first = active.find((l) => !counting.has(l.id))
     return (
          <TokScanFormModal
               title={copy.title}
               draftKey="stocktake-start"
               isOpen
               onOpenChange={(open) => !open && onClose()}
               successMessage={copy.done}
               action={saveNewStocktake}
               validate={(data) => validate(startStocktakeSchema, formValues(data))}
               fields={START_STOCKTAKE_FIELDS}
               submitLabel={copy.save}
               pendingLabel={copy.saving}
               errorText={(code) => m.errors[code]}
          >
               {(form) => (
                    <div className="space-y-4 pb-2">
                         <Field
                              id={form.id('location')}
                              label={copy.location}
                              error={form.error('location')}
                              required
                         >
                              <Select
                                   {...form.fieldProps('location')}
                                   defaultValue={first ? String(first.id) : ''}
                              >
                                   {active.map((l) => (
                                        <option
                                             key={l.id}
                                             value={l.id}
                                             disabled={counting.has(l.id)}
                                        >
                                             {counting.has(l.id)
                                                  ? interpolate(copy.counting, { name: l.name })
                                                  : l.name}
                                        </option>
                                   ))}
                              </Select>
                         </Field>
                         <p className="rounded-xl bg-paper px-3 py-2 text-xs text-ink-2">
                              {copy.hint}
                         </p>
                         <Field id={form.id('note')} label={copy.note} error={form.error('note')}>
                              <input
                                   {...form.fieldProps('note')}
                                   placeholder={copy.notePlaceholder}
                                   maxLength={STOCKTAKE_LIMITS.note}
                                   className={inputClass}
                              />
                         </Field>
                    </div>
               )}
          </TokScanFormModal>
     )
}

type Section = { key: string; title: string; lines: StocktakeRow['lines'] }

/** The count's lines shelf by shelf: by group (the owner's order), then name; no group last */
function sections(
     stocktake: StocktakeRow,
     itemById: ReadonlyMap<number, StocktakeItem>,
     groups: StockGroupOption[],
     locale: Locale,
     noGroup: string,
): Section[] {
     const name = (item: number) => {
          const i = itemById.get(item)
          return i ? pickText(i.name, locale) : '—'
     }
     const byGroup = new Map<number | null, StocktakeRow['lines']>()
     for (const l of stocktake.lines) {
          const group = itemById.get(l.item)?.group ?? null
          byGroup.set(group, [...(byGroup.get(group) ?? []), l])
     }
     const sorted = (lines: StocktakeRow['lines']) =>
          [...lines].sort((a, b) => name(a.item).localeCompare(name(b.item)))
     const out: Section[] = groups
          .filter((g) => byGroup.has(g.id))
          .map((g) => ({
               key: String(g.id),
               title: pickText(g.name, locale),
               lines: sorted(byGroup.get(g.id)!),
          }))
     // Lines whose group was deleted fall under "No group" too
     const known = new Set(groups.map((g) => g.id))
     const rest = [...byGroup].filter(([g]) => g === null || !known.has(g)).flatMap(([, l]) => l)
     if (rest.length) out.push({ key: 'none', title: noGroup, lines: sorted(rest) })
     return out
}

/**
 * Count a location (spec §4.3) — a phone-friendly list, shelf by shelf (grouped), with search and
 * "Only not counted": per item what tok-scan expected when counting started, the count, and the
 * difference as it is typed. **Same** copies the expected number (most lines match). Empty = not
 * counted. **Save counts** keeps the count open; typed values stay on this device until saved or
 * Cancel (house rule), so a long count survives a reload.
 */
export function CountModal({
     stocktake,
     items,
     groups,
     location,
     onClose,
}: {
     stocktake: StocktakeRow
     items: StocktakeItem[]
     groups: StockGroupOption[]
     location: string
     onClose: () => void
}) {
     const { m, locale } = useTranslations('inventoryStocktakes')
     const units = useTranslations('inventoryStockItems').m.units
     const copy = m.count
     const itemById = new Map(items.map((i) => [i.id, i]))
     const saved = Object.fromEntries(
          stocktake.lines.map((l) => [l.item, l.counted === null ? '' : String(l.counted)]),
     )
     const [counts, setCounts, clearCounts] = usePersistedState<Record<number, string>>(
          `tok-scan:stocktake-counts:${stocktake.id}`,
          saved,
     )
     const [search, setSearch] = useState('')
     const [onlyLeft, setOnlyLeft] = useState(false)
     const value = (item: number) => counts[item] ?? saved[item] ?? ''
     const total = stocktake.lines.length
     const done = stocktake.lines.filter((l) => value(l.item).trim() !== '').length
     const needle = search.trim().toLowerCase()
     const shows = (item: number) => {
          const i = itemById.get(item)
          if (onlyLeft && value(item).trim() !== '') return false
          if (!needle) return true
          return !!i && pickText(i.name, locale).toLowerCase().includes(needle)
     }
     const all = sections(stocktake, itemById, groups, locale, copy.noGroup)
     const anyShown = stocktake.lines.some((l) => shows(l.item))
     const close = () => {
          clearCounts()
          onClose()
     }

     return (
          <TokScanFormModal
               title={interpolate(copy.title, { number: stocktake.number })}
               description={interpolate(copy.intro, { location })}
               draftKey={`stocktake-count-${stocktake.id}`}
               size="lg"
               isOpen
               onOpenChange={(open) => !open && close()}
               onSuccess={clearCounts}
               successMessage={copy.saved}
               action={saveCounts}
               validate={(data) =>
                    validate(stocktakeCountsSchema, formValues(data, STOCKTAKE_COUNT_LIST_FIELDS))
               }
               fields={STOCKTAKE_COUNTS_FIELDS}
               submitLabel={copy.save}
               pendingLabel={copy.saving}
               errorText={(code) => m.errors[code]}
          >
               {(form) => (
                    <div className="space-y-4 pb-2">
                         <input type="hidden" name="id" value={stocktake.id} />
                         <div className="sticky top-0 z-10 -mx-1 space-y-2 bg-white px-1 pb-2">
                              <label className="relative block">
                                   <span className="sr-only">{copy.search}</span>
                                   <Search
                                        aria-hidden
                                        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3"
                                   />
                                   <input
                                        type="search"
                                        data-no-persist
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                        placeholder={copy.search}
                                        className={cn(inputClass, 'pl-9')}
                                   />
                              </label>
                              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                                   <label className="inline-flex items-center gap-2 text-ink-2">
                                        <input
                                             type="checkbox"
                                             data-no-persist
                                             checked={onlyLeft}
                                             onChange={(e) => setOnlyLeft(e.target.checked)}
                                             className="size-4 accent-brand-700"
                                        />
                                        {copy.onlyLeft}
                                   </label>
                                   <span className="tabular font-semibold text-ink">
                                        {interpolate(copy.progress, {
                                             counted: localizeDigits(done, locale),
                                             total: localizeDigits(total, locale),
                                        })}
                                   </span>
                              </div>
                              <div
                                   aria-hidden
                                   className="h-1.5 overflow-hidden rounded-full bg-paper"
                              >
                                   <div
                                        className="h-full rounded-full bg-brand-700 transition-[width]"
                                        style={{ width: `${total ? (done / total) * 100 : 0}%` }}
                                   />
                              </div>
                         </div>

                         {all.map((section) => {
                              const visible = section.lines.some((l) => shows(l.item))
                              return (
                                   <section key={section.key} hidden={!visible}>
                                        <h3 className="mb-2 text-xs font-semibold tracking-wide text-ink-3 uppercase">
                                             {section.title}
                                        </h3>
                                        <ul className="space-y-2">
                                             {section.lines.map((l) => {
                                                  const item = itemById.get(l.item)
                                                  const unit = item ? units[item.baseUnit] : ''
                                                  const name = item
                                                       ? pickText(item.name, locale)
                                                       : '—'
                                                  const raw = value(l.item).replace(/,/g, '').trim()
                                                  const n = raw === '' ? null : Number(raw)
                                                  const difference =
                                                       n === null || !Number.isFinite(n)
                                                            ? null
                                                            : roundQty(n - l.expected)
                                                  return (
                                                       <li
                                                            key={l.item}
                                                            hidden={!shows(l.item)}
                                                            className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 rounded-xl border border-line p-3"
                                                       >
                                                            <input
                                                                 type="hidden"
                                                                 name="countItem"
                                                                 value={l.item}
                                                            />
                                                            <div className="min-w-0">
                                                                 <p className="truncate text-sm font-medium text-ink">
                                                                      {name}
                                                                 </p>
                                                                 <p className="tabular text-xs text-ink-3">
                                                                      {interpolate(copy.expected, {
                                                                           quantity: `${qty(l.expected)} ${unit}`,
                                                                      })}
                                                                      {difference !== null &&
                                                                           difference !== 0 && (
                                                                                <span
                                                                                     className={cn(
                                                                                          'ml-2 font-semibold',
                                                                                          difference <
                                                                                               0
                                                                                               ? 'text-error'
                                                                                               : 'text-brand-700',
                                                                                     )}
                                                                                >
                                                                                     {signed(
                                                                                          difference,
                                                                                     )}{' '}
                                                                                     {unit}
                                                                                </span>
                                                                           )}
                                                                      {difference === 0 && (
                                                                           <Check
                                                                                aria-label={
                                                                                     copy.matches
                                                                                }
                                                                                className="ml-2 inline size-3.5 text-brand-700"
                                                                           />
                                                                      )}
                                                                 </p>
                                                            </div>
                                                            <div className="flex items-center gap-2">
                                                                 <button
                                                                      type="button"
                                                                      aria-label={interpolate(
                                                                           copy.sameN,
                                                                           { item: name },
                                                                      )}
                                                                      onClick={() => {
                                                                           setCounts((all) => ({
                                                                                ...all,
                                                                                [l.item]: String(
                                                                                     l.expected,
                                                                                ),
                                                                           }))
                                                                           form.clearError('lines')
                                                                      }}
                                                                      className="h-10 rounded-lg border border-line px-2.5 text-xs font-semibold text-ink-2 hover:bg-paper"
                                                                 >
                                                                      {copy.same}
                                                                 </button>
                                                                 <input
                                                                      name="countQuantity"
                                                                      data-no-persist
                                                                      inputMode="decimal"
                                                                      autoComplete="off"
                                                                      aria-label={interpolate(
                                                                           copy.countedN,
                                                                           { item: name, unit },
                                                                      )}
                                                                      placeholder={unit}
                                                                      value={value(l.item)}
                                                                      onChange={(e) => {
                                                                           setCounts((all) => ({
                                                                                ...all,
                                                                                [l.item]:
                                                                                     e.target.value,
                                                                           }))
                                                                           form.clearError('lines')
                                                                      }}
                                                                      className={cn(
                                                                           inputClass,
                                                                           'tabular w-28 text-right',
                                                                      )}
                                                                 />
                                                            </div>
                                                       </li>
                                                  )
                                             })}
                                        </ul>
                                   </section>
                              )
                         })}
                         {!anyShown && (
                              <p className="py-6 text-center text-sm text-ink-3">{copy.noMatch}</p>
                         )}
                         {form.error('lines') && (
                              <p role="alert" className="text-sm text-error">
                                   {form.error('lines')}
                              </p>
                         )}
                    </div>
               )}
          </TokScanFormModal>
     )
}

/** One line of the review / details list */
function DifferenceList({
     lines,
     itemById,
}: {
     lines: { item: number; expected: number; counted: number; difference: number; value: number }[]
     itemById: ReadonlyMap<number, StocktakeItem>
}) {
     const { m, locale } = useTranslations('inventoryStocktakes')
     const units = useTranslations('inventoryStockItems').m.units
     const copy = m.complete.columns
     return (
          <table className="w-full text-sm">
               <thead>
                    <tr className="border-b border-line text-left text-xs text-ink-3">
                         <th className="py-2 pr-2 font-medium">{copy.item}</th>
                         <th className="py-2 pr-2 text-right font-medium">{copy.expected}</th>
                         <th className="py-2 pr-2 text-right font-medium">{copy.counted}</th>
                         <th className="py-2 pr-2 text-right font-medium">{copy.difference}</th>
                         <th className="py-2 text-right font-medium">{copy.value}</th>
                    </tr>
               </thead>
               <tbody>
                    {lines.map((l) => {
                         const item = itemById.get(l.item)
                         const unit = item ? units[item.baseUnit] : ''
                         return (
                              <tr key={l.item} className="border-b border-line/60">
                                   <td className="py-2 pr-2 text-ink">
                                        {item ? pickText(item.name, locale) : '—'}
                                   </td>
                                   <td className="tabular py-2 pr-2 text-right text-ink-3">
                                        {qty(l.expected)} {unit}
                                   </td>
                                   <td className="tabular py-2 pr-2 text-right text-ink">
                                        {qty(l.counted)} {unit}
                                   </td>
                                   <td
                                        className={cn(
                                             'tabular py-2 pr-2 text-right font-semibold',
                                             l.difference < 0 ? 'text-error' : 'text-brand-700',
                                        )}
                                   >
                                        {signed(l.difference)} {unit}
                                   </td>
                                   <td
                                        className={cn(
                                             'tabular py-2 text-right',
                                             l.value < 0 ? 'text-error' : 'text-ink-2',
                                        )}
                                   >
                                        {signedMoney(l.value)}
                                   </td>
                              </tr>
                         )
                    })}
               </tbody>
          </table>
     )
}

/**
 * Review & complete (spec §4.3): what the counts change — each counted item against the stock NOW
 * (a sale during the count is not taken twice), its value at average cost, the total — then
 * Complete. Items not counted don't change. Warns when the stock moved while counting.
 */
export function CompleteModal({
     stocktake,
     items,
     onHand,
     location,
     onClose,
}: {
     stocktake: StocktakeRow
     items: StocktakeItem[]
     onHand: StockOnHand
     location: string
     onClose: () => void
}) {
     const { m, locale } = useTranslations('inventoryStocktakes')
     const common = useTranslations('common').m
     const copy = m.complete
     const [pending, startTransition] = useTransition()
     const itemById = new Map(items.map((i) => [i.id, i]))
     const now = new Map(
          stocktake.lines.map((l) => [l.item, onHand[l.item]?.[stocktake.location] ?? 0]),
     )
     const cost = new Map(items.map((i) => [i.id, i.averageCost]))
     const result = countDifferences(stocktake.lines, now, cost)
     const changed = result.lines.filter((l) => l.difference !== 0)
     const counted = result.lines.length
     const moved = stocktake.lines.filter(
          (l) => l.counted !== null && roundQty(now.get(l.item) ?? 0) !== roundQty(l.expected),
     ).length

     const complete = () =>
          startTransition(async () => {
               const done = await finishStocktake(stocktake.id)
               if (done.ok) {
                    toast.success(copy.done)
                    onClose()
               } else toast.error(m.errors[done.error])
          })

     return (
          <TokScanModal
               title={interpolate(copy.title, { number: stocktake.number })}
               description={location}
               placement="center"
               size="lg"
               isOpen
               onOpenChange={(open) => !open && onClose()}
          >
               <ModalBody className="space-y-3">
                    {counted === 0 ? (
                         <p className="rounded-xl bg-saffron-50 px-3 py-2 text-sm text-ink">
                              {copy.notCounted}
                         </p>
                    ) : (
                         <>
                              <p className="text-sm text-ink-2">
                                   {interpolate(copy.intro, {
                                        counted: localizeDigits(counted, locale),
                                        total: localizeDigits(stocktake.lines.length, locale),
                                   })}
                              </p>
                              {moved > 0 && (
                                   <p className="rounded-xl bg-saffron-50 px-3 py-2 text-xs text-ink">
                                        {interpolate(copy.moved, {
                                             count: localizeDigits(moved, locale),
                                        })}
                                   </p>
                              )}
                              {changed.length === 0 ? (
                                   <p className="rounded-xl bg-brand-50 px-3 py-2 text-sm text-brand-800">
                                        {copy.none}
                                   </p>
                              ) : (
                                   <>
                                        <DifferenceList lines={changed} itemById={itemById} />
                                        <p className="flex justify-between pt-1 text-sm font-semibold text-ink">
                                             <span>{copy.total}</span>
                                             <span
                                                  className={cn(
                                                       'tabular',
                                                       result.value < 0 && 'text-error',
                                                  )}
                                             >
                                                  {signedMoney(result.value)}
                                             </span>
                                        </p>
                                   </>
                              )}
                         </>
                    )}
               </ModalBody>
               <ModalFooter>
                    <button type="button" onClick={onClose} className={BUTTON_SECONDARY}>
                         {common.actions.cancel}
                    </button>
                    {counted > 0 && (
                         <button
                              type="button"
                              disabled={pending}
                              onClick={complete}
                              className={BUTTON_PRIMARY}
                         >
                              {pending ? copy.saving : copy.save}
                         </button>
                    )}
               </ModalFooter>
          </TokScanModal>
     )
}

/** A completed count: what it found (only the lines that changed), when and by whom */
export function StocktakeDetailsModal({
     stocktake,
     items,
     location,
     onClose,
}: {
     stocktake: StocktakeRow
     items: StocktakeItem[]
     location: string
     onClose: () => void
}) {
     const { m, locale } = useTranslations('inventoryStocktakes')
     const copy = m.details
     const itemById = new Map(items.map((i) => [i.id, i]))
     const lines = stocktake.lines.flatMap((l) =>
          l.counted !== null && l.difference !== null && l.difference !== 0
               ? [
                      {
                           item: l.item,
                           expected: l.expected,
                           counted: l.counted,
                           difference: l.difference,
                           value: Math.round(l.difference * (l.unitCost ?? 0) * 100) / 100,
                      },
                 ]
               : [],
     )
     const counted = stocktake.lines.filter((l) => l.counted !== null).length
     return (
          <TokScanModal
               title={stocktake.number}
               description={interpolate(copy.intro, {
                    location,
                    at: formatDateTime(stocktake.completedAt ?? stocktake.startedAt, locale),
                    by: stocktake.completedBy ?? stocktake.by,
               })}
               placement="center"
               size="lg"
               isOpen
               onOpenChange={(open) => !open && onClose()}
          >
               <ModalBody className="space-y-3 pb-5">
                    {stocktake.note && <p className="text-sm text-ink-2">{stocktake.note}</p>}
                    <p className="text-sm text-ink-2">
                         {interpolate(copy.counted, {
                              counted: localizeDigits(counted, locale),
                              total: localizeDigits(stocktake.lines.length, locale),
                         })}
                    </p>
                    {lines.length === 0 ? (
                         <p className="rounded-xl bg-brand-50 px-3 py-2 text-sm text-brand-800">
                              {m.complete.none}
                         </p>
                    ) : (
                         <>
                              <DifferenceList lines={lines} itemById={itemById} />
                              <p className="flex justify-between pt-1 text-sm font-semibold text-ink">
                                   <span>{m.complete.total}</span>
                                   <span
                                        className={cn(
                                             'tabular',
                                             (stocktake.value ?? 0) < 0 && 'text-error',
                                        )}
                                   >
                                        {signedMoney(stocktake.value ?? 0)}
                                   </span>
                              </p>
                         </>
                    )}
               </ModalBody>
          </TokScanModal>
     )
}
