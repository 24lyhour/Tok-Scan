'use client'

import { Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'

import { useTranslations } from '@/i18n/client'
import { Field, inputClass, Select } from '@/shared/components/form'
import { TokScanFormModal } from '@/shared/components/tok-scan-modal'
import { interpolate } from '@/shared/i18n/format'
import { pickText } from '@/shared/i18n/translated-text'
import { usePersistedState } from '@/shared/lib/use-persisted-state'
import { cn } from '@/shared/lib/utils'
import { formValues } from '@/shared/lib/validation'

import { STOCK_TRANSFER_LIMITS } from '../../collections/stock-transfers/constants'
import type { StockItemOption, StockOnHand } from '../../types/stock'
import type { TransferLocationOption, TransferRow } from '../../types/transfer'
import { validate } from '../../validation/transfer.errors'
import {
     RECEIVE_TRANSFER_FIELDS,
     RECEIVE_TRANSFER_LIST_FIELDS,
     receiveTransferSchema,
     TRANSFER_FIELDS,
     TRANSFER_LIST_FIELDS,
     transferSchema,
} from '../../validation/transfer.schema'
import { saveTransfer, saveTransferReceipt } from './actions'

type Line = { item: string; quantity: string }
const EMPTY: Line = { item: '', quantity: '' }
const LINES_KEY = 'tok-scan:transfer-lines'

const qty = (v: number) => v.toLocaleString('en-US', { maximumFractionDigits: 3 })

/** "Kitchen" here, "Kitchen · Riverside" at another branch */
export const locationLabel = (l: TransferLocationOption | undefined) =>
     !l ? '—' : l.here ? l.name : `${l.name} · ${l.outlet.name}`

/**
 * New transfer (Module 17 spec §3.6) — the standard form drawer: from a location of this branch, to
 * another location here or at another branch, one line per item in its base unit (with what the
 * "from" location has), a note. Lines are kept on this device until Send or Cancel (house rule).
 */
export function TransferFormModal({
     items,
     locations,
     onHand,
     onClose,
}: {
     items: StockItemOption[]
     locations: TransferLocationOption[]
     onHand: StockOnHand
     onClose: () => void
}) {
     const { m, locale } = useTranslations('inventoryTransfers')
     const units = useTranslations('inventoryStockItems').m.units
     const copy = m.form
     const active = locations.filter((l) => !l.archived)
     const mine = active.filter((l) => l.here)
     const others = active.filter((l) => !l.here)
     const branches = [...new Map(others.map((l) => [l.outlet.id, l.outlet.name]))]
     const [from, setFrom] = useState(String(mine[0]?.id ?? ''))
     const [to, setTo] = useState(String(mine.find((l) => String(l.id) !== from)?.id ?? ''))
     const [lines, setLines, clearLines] = usePersistedState<Line[]>(LINES_KEY, [EMPTY])
     const byId = new Map(items.map((i) => [String(i.id), i]))
     const used = new Set(lines.map((l) => l.item))
     const toLocation = active.find((l) => String(l.id) === to)
     const fromLocation = mine.find((l) => String(l.id) === from)
     const update = (i: number, patch: Partial<Line>) =>
          setLines((all) => all.map((l, j) => (j === i ? { ...l, ...patch } : l)))
     const close = () => {
          clearLines()
          onClose()
     }

     return (
          <TokScanFormModal
               title={copy.title}
               draftKey="stock-transfer"
               isOpen
               onOpenChange={(open) => !open && close()}
               onSuccess={clearLines}
               successMessage={toLocation?.here ? copy.moved : copy.sent}
               action={saveTransfer}
               validate={(data) => validate(transferSchema, formValues(data, TRANSFER_LIST_FIELDS))}
               fields={TRANSFER_FIELDS}
               submitLabel={copy.save}
               pendingLabel={copy.saving}
               errorText={(code) => m.errors[code]}
          >
               {(form) => (
                    <div className="space-y-4 pb-2">
                         <div className="grid gap-4 sm:grid-cols-2">
                              <Field
                                   id={form.id('from')}
                                   label={copy.from}
                                   error={form.error('from')}
                                   required
                              >
                                   <Select
                                        {...form.fieldProps('from')}
                                        data-no-persist
                                        value={from}
                                        onChange={(e) => {
                                             setFrom(e.target.value)
                                             form.clearError('to')
                                        }}
                                   >
                                        {mine.map((l) => (
                                             <option key={l.id} value={l.id}>
                                                  {l.name}
                                             </option>
                                        ))}
                                   </Select>
                              </Field>
                              <Field
                                   id={form.id('to')}
                                   label={copy.to}
                                   error={form.error('to')}
                                   required
                              >
                                   <Select
                                        {...form.fieldProps('to')}
                                        data-no-persist
                                        value={to}
                                        onChange={(e) => {
                                             setTo(e.target.value)
                                             form.clearError('to')
                                        }}
                                   >
                                        <optgroup label={copy.thisBranch}>
                                             {mine.map((l) => (
                                                  <option key={l.id} value={l.id}>
                                                       {l.name}
                                                  </option>
                                             ))}
                                        </optgroup>
                                        {branches.map(([id, name]) => (
                                             <optgroup key={id} label={name}>
                                                  {others
                                                       .filter((l) => l.outlet.id === id)
                                                       .map((l) => (
                                                            <option key={l.id} value={l.id}>
                                                                 {locationLabel(l)}
                                                            </option>
                                                       ))}
                                             </optgroup>
                                        ))}
                                   </Select>
                              </Field>
                         </div>
                         {toLocation && (
                              <p className="rounded-xl bg-paper px-3 py-2 text-xs text-ink-2">
                                   {toLocation.here
                                        ? copy.hereHint
                                        : interpolate(copy.awayHint, {
                                               branch: toLocation.outlet.name,
                                          })}
                              </p>
                         )}

                         <fieldset>
                              <legend className="mb-2 text-sm font-semibold text-ink">
                                   {copy.lines}
                              </legend>
                              <ul className="space-y-3">
                                   {lines.map((line, i) => {
                                        const item = byId.get(line.item)
                                        const there = item
                                             ? (onHand[item.id]?.[Number(from)] ?? 0)
                                             : null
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
                                                                      update(i, {
                                                                           item: e.target.value,
                                                                      })
                                                                      form.clearError('lines')
                                                                 }}
                                                            >
                                                                 <option value="">
                                                                      {copy.pickItem}
                                                                 </option>
                                                                 {items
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
                                                  <label className="block text-xs text-ink-3">
                                                       {interpolate(copy.quantity, {
                                                            unit: item ? units[item.baseUnit] : '',
                                                       })}
                                                       <input
                                                            name="lineQuantity"
                                                            data-no-persist
                                                            inputMode="decimal"
                                                            aria-label={interpolate(
                                                                 copy.quantityN,
                                                                 {
                                                                      n: i + 1,
                                                                 },
                                                            )}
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
                                                  {item && fromLocation && there !== null && (
                                                       <p
                                                            className={cn(
                                                                 'tabular text-right text-xs',
                                                                 there <= 0
                                                                      ? 'text-error'
                                                                      : 'text-ink-3',
                                                            )}
                                                       >
                                                            {interpolate(copy.available, {
                                                                 quantity: `${qty(there)} ${units[item.baseUnit]}`,
                                                                 location: fromLocation.name,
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
                              {lines.length < STOCK_TRANSFER_LIMITS.lines && (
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

                         <Field id={form.id('note')} label={copy.note} error={form.error('note')}>
                              <input
                                   {...form.fieldProps('note')}
                                   maxLength={STOCK_TRANSFER_LIMITS.note}
                                   className={inputClass}
                              />
                         </Field>
                    </div>
               )}
          </TokScanFormModal>
     )
}

/**
 * Receive a transfer sent to this branch (spec §4.2): each line with what was sent, and what
 * arrived (filled with what was sent; less = a shortfall, kept on the transfer).
 */
export function ReceiveTransferModal({
     transfer,
     items,
     locations,
     onClose,
}: {
     transfer: TransferRow
     items: StockItemOption[]
     locations: TransferLocationOption[]
     onClose: () => void
}) {
     const { m, locale } = useTranslations('inventoryTransfers')
     const units = useTranslations('inventoryStockItems').m.units
     const copy = m.receive
     const itemById = new Map(items.map((i) => [i.id, i]))
     const locationById = new Map(locations.map((l) => [l.id, l]))

     return (
          <TokScanFormModal
               title={interpolate(copy.title, { number: transfer.number })}
               description={interpolate(copy.intro, {
                    from: locationLabel(locationById.get(transfer.from)),
                    to: locationLabel(locationById.get(transfer.to)),
               })}
               draftKey={`receive-transfer-${transfer.id}`}
               isOpen
               onOpenChange={(open) => !open && onClose()}
               successMessage={copy.done}
               action={saveTransferReceipt}
               validate={(data) =>
                    validate(receiveTransferSchema, formValues(data, RECEIVE_TRANSFER_LIST_FIELDS))
               }
               fields={RECEIVE_TRANSFER_FIELDS}
               submitLabel={copy.save}
               pendingLabel={copy.saving}
               errorText={(code) => m.errors[code]}
          >
               {(form) => (
                    <div className="space-y-3 pb-2">
                         <input type="hidden" name="id" value={transfer.id} />
                         {transfer.lines.map((l) => {
                              const item = itemById.get(l.item)
                              const unit = item ? units[item.baseUnit] : ''
                              const name = item ? pickText(item.name, locale) : '—'
                              return (
                                   <div
                                        key={l.item}
                                        className="grid grid-cols-[1fr_auto] items-end gap-3 rounded-xl border border-line p-3"
                                   >
                                        <input type="hidden" name="receivedItem" value={l.item} />
                                        <label className="block text-xs text-ink-3">
                                             <span className="mb-1 block text-sm font-medium text-ink">
                                                  {name}
                                             </span>
                                             {interpolate(copy.arrivedN, { item: name, unit })}
                                             <input
                                                  name="receivedQuantity"
                                                  data-no-persist
                                                  inputMode="decimal"
                                                  defaultValue={String(l.sent)}
                                                  onChange={() => form.clearError('lines')}
                                                  className={cn(inputClass, 'mt-1')}
                                             />
                                        </label>
                                        <p className="tabular pb-2 text-right text-sm text-ink-2">
                                             {interpolate(copy.sent, {
                                                  quantity: `${qty(l.sent)} ${unit}`,
                                             })}
                                        </p>
                                   </div>
                              )
                         })}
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
