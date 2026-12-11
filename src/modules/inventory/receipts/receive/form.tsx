'use client'

import { Plus, Trash2 } from 'lucide-react'

import { useTranslations } from '@/i18n/client'
import { Field, inputClass, Select } from '@/shared/components/form'
import { TokScanFormModal } from '@/shared/components/tok-scan-modal'
import { formatMoney, interpolate } from '@/shared/i18n/format'
import { pickText } from '@/shared/i18n/translated-text'
import { usePersistedState } from '@/shared/lib/use-persisted-state'
import { cn } from '@/shared/lib/utils'
import { formValues } from '@/shared/lib/validation'

import { STOCK_RECEIPT_LIMITS } from '../../collections/stock-receipts/constants'
import type { ReceiveItemOption } from '../../types/receipt'
import type { StockLocationOption } from '../../types/stock'
import { validate } from '../../validation/receipt.errors'
import { RECEIPT_FIELDS, RECEIPT_LIST_FIELDS, receiptSchema } from '../../validation/receipt.schema'
import { saveReceipt } from './actions'

type Line = { item: string; quantity: string; cost: string }
const EMPTY: Line = { item: '', quantity: '', cost: '' }
const LINES_KEY = 'tok-scan:receipt-lines'

const num = (v: string) => Number(v.replace(/,/g, '').trim())

/**
 * Receive goods (Module 17 spec §3.5) — the standard form drawer: which location, the supplier and
 * their invoice number, then one line per item: how many buying units came (2 sacks) and the cost of
 * one (filled with its current cost). The total adds up as lines are typed; the lines are kept on
 * this device until Save or Cancel (house rule).
 */
export function ReceiveFormModal({
     items,
     locations,
     onClose,
}: {
     items: ReceiveItemOption[]
     locations: StockLocationOption[]
     onClose: () => void
}) {
     const { m, locale } = useTranslations('inventoryReceipts')
     const units = useTranslations('inventoryStockItems').m.units
     const copy = m.form
     const [lines, setLines, clearLines] = usePersistedState<Line[]>(LINES_KEY, [EMPTY])
     const offered = items.filter((i) => !i.archived)
     const byId = new Map(offered.map((i) => [String(i.id), i]))
     const used = new Set(lines.map((l) => l.item))
     const update = (i: number, patch: Partial<Line>) =>
          setLines((all) => all.map((l, j) => (j === i ? { ...l, ...patch } : l)))
     /** "sack 25 kg" or the base unit */
     const buyLabel = (item: ReceiveItemOption | undefined) =>
          item ? item.buyUnit || units[item.baseUnit] : ''
     const lineTotal = (l: Line) => {
          const q = num(l.quantity)
          const c = l.cost.trim() === '' ? 0 : num(l.cost)
          return Number.isFinite(q) && Number.isFinite(c) && q > 0 ? q * c : 0
     }
     const total = lines.reduce((sum, l) => sum + lineTotal(l), 0)
     const money = (v: number) => formatMoney(v, 'USD', { cents: true })
     const close = () => {
          clearLines()
          onClose()
     }

     return (
          <TokScanFormModal
               title={copy.title}
               draftKey="receive-goods"
               isOpen
               onOpenChange={(open) => !open && close()}
               onSuccess={clearLines}
               action={saveReceipt}
               validate={(data) => validate(receiptSchema, formValues(data, RECEIPT_LIST_FIELDS))}
               fields={RECEIPT_FIELDS}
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
                                   defaultValue={String(locations[0]?.id ?? '')}
                              >
                                   {locations.map((l) => (
                                        <option key={l.id} value={l.id}>
                                             {l.name}
                                        </option>
                                   ))}
                              </Select>
                         </Field>
                         <div className="grid gap-4 sm:grid-cols-2">
                              <Field
                                   id={form.id('supplier')}
                                   label={copy.supplier}
                                   error={form.error('supplier')}
                              >
                                   <input
                                        {...form.fieldProps('supplier')}
                                        maxLength={STOCK_RECEIPT_LIMITS.supplier}
                                        placeholder={copy.supplierPlaceholder}
                                        className={inputClass}
                                   />
                              </Field>
                              <Field
                                   id={form.id('invoiceRef')}
                                   label={copy.invoiceRef}
                                   error={form.error('invoiceRef')}
                              >
                                   <input
                                        {...form.fieldProps('invoiceRef')}
                                        maxLength={STOCK_RECEIPT_LIMITS.invoiceRef}
                                        className={inputClass}
                                   />
                              </Field>
                         </div>

                         <fieldset>
                              <legend className="mb-2 text-sm font-semibold text-ink">
                                   {copy.lines}
                              </legend>
                              <ul className="space-y-3">
                                   {lines.map((line, i) => {
                                        const item = byId.get(line.item)
                                        return (
                                             <li
                                                  key={i}
                                                  className="space-y-2 rounded-xl border border-line p-3"
                                             >
                                                  <div className="flex items-center gap-2">
                                                       <span className="min-w-0 flex-1">
                                                            <Select
                                                                 name="lineItem"
                                                                 data-no-persist
                                                                 aria-label={interpolate(
                                                                      copy.itemN,
                                                                      {
                                                                           n: i + 1,
                                                                      },
                                                                 )}
                                                                 value={line.item}
                                                                 onChange={(e) => {
                                                                      const next = byId.get(
                                                                           e.target.value,
                                                                      )
                                                                      // Its current cost for one buying unit
                                                                      const cost =
                                                                           next &&
                                                                           next.averageCost > 0
                                                                                ? String(
                                                                                       Math.round(
                                                                                            next.averageCost *
                                                                                                 next.buyFactor *
                                                                                                 100,
                                                                                       ) / 100,
                                                                                  )
                                                                                : ''
                                                                      update(i, {
                                                                           item: e.target.value,
                                                                           cost: line.cost || cost,
                                                                      })
                                                                      form.clearError('lines')
                                                                 }}
                                                            >
                                                                 <option value="">
                                                                      {copy.pickItem}
                                                                 </option>
                                                                 {offered
                                                                      .filter(
                                                                           (o) =>
                                                                                String(o.id) ===
                                                                                     line.item ||
                                                                                !used.has(
                                                                                     String(o.id),
                                                                                ),
                                                                      )
                                                                      .map((o) => (
                                                                           <option
                                                                                key={o.id}
                                                                                value={o.id}
                                                                           >
                                                                                {pickText(
                                                                                     o.name,
                                                                                     locale,
                                                                                )}
                                                                           </option>
                                                                      ))}
                                                            </Select>
                                                       </span>
                                                       <button
                                                            type="button"
                                                            aria-label={interpolate(copy.removeN, {
                                                                 n: i + 1,
                                                            })}
                                                            onClick={() =>
                                                                 setLines((all) =>
                                                                      all.length > 1
                                                                           ? all.filter(
                                                                                  (_, j) => j !== i,
                                                                             )
                                                                           : [EMPTY],
                                                                 )
                                                            }
                                                            className="flex size-10 shrink-0 items-center justify-center rounded-lg text-ink-3 hover:bg-paper hover:text-error"
                                                       >
                                                            <Trash2
                                                                 aria-hidden
                                                                 className="size-4"
                                                            />
                                                       </button>
                                                  </div>
                                                  <div className="grid grid-cols-2 gap-2">
                                                       <label className="block text-xs text-ink-3">
                                                            {interpolate(copy.quantity, {
                                                                 unit: buyLabel(item),
                                                            })}
                                                            <input
                                                                 name="lineQuantity"
                                                                 data-no-persist
                                                                 inputMode="decimal"
                                                                 value={line.quantity}
                                                                 onChange={(e) => {
                                                                      update(i, {
                                                                           quantity: e.target.value,
                                                                      })
                                                                      form.clearError('lines')
                                                                 }}
                                                                 className={cn(inputClass, 'mt-1')}
                                                            />
                                                       </label>
                                                       <label className="block text-xs text-ink-3">
                                                            {interpolate(copy.cost, {
                                                                 unit: buyLabel(item),
                                                            })}
                                                            <input
                                                                 name="lineCost"
                                                                 data-no-persist
                                                                 inputMode="decimal"
                                                                 placeholder="0.00"
                                                                 value={line.cost}
                                                                 onChange={(e) => {
                                                                      update(i, {
                                                                           cost: e.target.value,
                                                                      })
                                                                      form.clearError('lines')
                                                                 }}
                                                                 className={cn(inputClass, 'mt-1')}
                                                            />
                                                       </label>
                                                  </div>
                                                  {item && lineTotal(line) > 0 && (
                                                       <p className="tabular text-right text-xs text-ink-2">
                                                            {interpolate(copy.lineTotal, {
                                                                 amount: money(lineTotal(line)),
                                                                 base: (
                                                                      num(line.quantity) *
                                                                      item.buyFactor
                                                                 ).toLocaleString('en-US', {
                                                                      maximumFractionDigits: 3,
                                                                 }),
                                                                 unit: units[item.baseUnit],
                                                            })}
                                                       </p>
                                                  )}
                                             </li>
                                        )
                                   })}
                              </ul>
                              {form.error('lines') && (
                                   <p role="alert" className="mt-2 text-sm text-error">
                                        {form.error('lines')}
                                   </p>
                              )}
                              {lines.length < STOCK_RECEIPT_LIMITS.lines && (
                                   <button
                                        type="button"
                                        onClick={() => setLines((all) => [...all, EMPTY])}
                                        className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-xl border border-line px-3 text-sm font-semibold text-ink hover:bg-paper"
                                   >
                                        <Plus aria-hidden className="size-4" />
                                        {copy.addLine}
                                   </button>
                              )}
                         </fieldset>

                         <p className="tabular flex justify-between rounded-2xl bg-paper px-4 py-3 text-sm font-semibold text-ink">
                              <span>{copy.total}</span>
                              <span>{money(total)}</span>
                         </p>
                         <p className="text-xs text-ink-3">{copy.costHint}</p>
                    </div>
               )}
          </TokScanFormModal>
     )
}
