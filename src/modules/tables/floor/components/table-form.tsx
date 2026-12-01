'use client'

import { useState } from 'react'

import { useTranslations } from '@/i18n/client'
import { ChoiceChips, Field, inputClass, Select, Stepper } from '@/shared/components/form'
import { TokScanFormModal } from '@/shared/components/tok-scan-modal'
import { SeatPreview } from '@/shared/components/seat-layers'
import { interpolate, plural } from '@/shared/i18n/format'
import { formValues } from '@/shared/lib/validation'

import {
     isSeatRotation,
     TABLE_DEFAULTS,
     TABLE_LIMITS,
     TABLE_ROTATIONS,
     TABLE_SHAPES,
     type TableShape,
} from '../../collections/tables/constants'
import { QrCode } from '../../components/qr-code'
import type { FloorTable, MenuOption } from '../../types'
import { validate } from '../../validation/errors'
import { TABLE_FIELDS, tableSchema } from '../../validation/table.schema'
import { saveTable } from '../actions'

/** Edit one table from the floor plan (double-click): zone, seats, shape, menu, and its QR code. */
export function TableFormModal({
     table,
     menus,
     isOpen,
     onOpenChange,
}: {
     table: FloorTable
     /** The restaurant's menus; none = no "Menu" field (every table shows all dishes) */
     menus: MenuOption[]
     isOpen: boolean
     onOpenChange: (open: boolean) => void
}) {
     const { m, locale } = useTranslations('tables')
     const common = useTranslations('common').m
     const copy = m.form
     const [seats, setSeats] = useState(table.seats)
     const [shape, setShape] = useState<TableShape>(table.shape)
     const [rotation, setRotation] = useState(String(table.rotation))
     const facing = Number(rotation)

     return (
          <TokScanFormModal
               title={interpolate(copy.title, { label: table.label })}
               isOpen={isOpen}
               onOpenChange={onOpenChange}
               action={saveTable}
               validate={(data) => validate(tableSchema, formValues(data))}
               fields={TABLE_FIELDS}
               submitLabel={copy.save}
               pendingLabel={copy.saving}
               successMessage={copy.saved}
               errorText={(code) => m.errors[code]}
          >
               {(form) => (
                    <div className="space-y-4 pb-2">
                         <input type="hidden" name="id" value={table.id} />
                         <Field id={form.id('zone')} label={copy.zone} error={form.error('zone')}>
                              <input
                                   {...form.fieldProps('zone')}
                                   maxLength={TABLE_LIMITS.zone}
                                   placeholder={copy.zonePlaceholder}
                                   defaultValue={table.zone}
                                   onChange={() => form.clearError('zone')}
                                   className={inputClass}
                              />
                         </Field>
                         <Field
                              id={form.id('seats')}
                              label={copy.seats}
                              error={form.error('seats')}
                              required
                         >
                              <Stepper
                                   id={form.id('seats')}
                                   name="seats"
                                   value={seats}
                                   min={1}
                                   max={TABLE_LIMITS.seats}
                                   onChange={(n) => {
                                        setSeats(n)
                                        form.clearError('seats')
                                   }}
                                   decreaseLabel={copy.fewer}
                                   increaseLabel={copy.more}
                                   invalid={Boolean(form.errors.seats)}
                              />
                         </Field>
                         <Field
                              id={form.id('shape')}
                              label={copy.shape}
                              error={form.error('shape')}
                              required
                         >
                              <ChoiceChips
                                   id={form.id('shape')}
                                   name="shape"
                                   label={copy.shape}
                                   options={TABLE_SHAPES.map((s) => ({
                                        value: s,
                                        label: copy.shapes[s],
                                   }))}
                                   value={shape}
                                   onChange={(next) => {
                                        setShape(next)
                                        form.clearError('shape')
                                   }}
                                   required
                                   invalid={Boolean(form.errors.shape)}
                              />
                         </Field>
                         <Field
                              id={form.id('rotation')}
                              label={copy.turn}
                              error={form.error('rotation')}
                              required
                         >
                              <ChoiceChips
                                   id={form.id('rotation')}
                                   name="rotation"
                                   label={copy.turn}
                                   options={TABLE_ROTATIONS.map((r) => ({
                                        value: String(r),
                                        label: `${r}°`,
                                   }))}
                                   value={rotation}
                                   onChange={(next) => {
                                        setRotation(next)
                                        form.clearError('rotation')
                                   }}
                                   required
                                   invalid={Boolean(form.errors.rotation)}
                              />
                              <p className="mt-1.5 text-xs text-ink-3">{copy.turnHint}</p>
                         </Field>
                         {/* What the table will look like on the floor plan — before saving */}
                         <figure className="rounded-xl border border-line bg-paper p-3">
                              <figcaption className="text-xs font-semibold text-ink-2">
                                   {copy.preview}
                              </figcaption>
                              <SeatPreview
                                   shape={shape}
                                   seats={seats}
                                   rotation={
                                        isSeatRotation(facing) ? facing : TABLE_DEFAULTS.rotation
                                   }
                                   label={table.label}
                                   caption={plural(locale, seats, common.seatLayer.seats)}
                                   className="mx-auto max-w-44"
                              />
                         </figure>
                         {menus.length > 0 && (
                              <Field
                                   id={form.id('menu')}
                                   label={copy.menu}
                                   error={form.error('menu')}
                              >
                                   <Select
                                        {...form.fieldProps('menu')}
                                        defaultValue={table.menu === null ? '' : String(table.menu)}
                                        onChange={() => form.clearError('menu')}
                                   >
                                        <option value="">{copy.menuAuto}</option>
                                        {menus.map((menu) => (
                                             <option key={menu.id} value={menu.id}>
                                                  {menu.name}
                                             </option>
                                        ))}
                                   </Select>
                                   <p className="mt-1.5 text-xs text-ink-3">{copy.menuHint}</p>
                              </Field>
                         )}
                         {/* No menus: keep the table on Auto */}
                         {menus.length === 0 && <input type="hidden" name="menu" value="" />}
                         <figure className="rounded-xl border border-line p-4">
                              <figcaption className="text-sm font-semibold text-ink">
                                   {copy.qr}
                              </figcaption>
                              <p className="mt-1 text-xs text-ink-3">{copy.qrHint}</p>
                              <QrCode
                                   value={table.qrUrl}
                                   label={table.label}
                                   className="mx-auto mt-3 w-40"
                              />
                              <p className="mt-2 text-center text-[0.6875rem] break-all text-ink-3">
                                   {table.qrUrl}
                              </p>
                         </figure>
                    </div>
               )}
          </TokScanFormModal>
     )
}
