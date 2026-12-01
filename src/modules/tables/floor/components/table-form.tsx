'use client'

import { useState } from 'react'

import { useTranslations } from '@/i18n/client'
import { ChoiceChips, Field, inputClass, Stepper } from '@/shared/components/form'
import { TokScanFormModal } from '@/shared/components/tok-scan-modal'
import { interpolate } from '@/shared/i18n/format'
import { formValues } from '@/shared/lib/validation'

import { TABLE_LIMITS, TABLE_SHAPES, type TableShape } from '../../collections/tables/constants'
import { QrCode } from '../../components/qr-code'
import type { FloorTable } from '../../types'
import { validate } from '../../validation/errors'
import { TABLE_FIELDS, tableSchema } from '../../validation/table.schema'
import { saveTable } from '../actions'

/** Edit one table from the floor plan (double-click): zone, seats, shape, and its QR code. */
export function TableFormModal({
     table,
     isOpen,
     onOpenChange,
}: {
     table: FloorTable
     isOpen: boolean
     onOpenChange: (open: boolean) => void
}) {
     const { m } = useTranslations('tables')
     const copy = m.form
     const [seats, setSeats] = useState(table.seats)
     const [shape, setShape] = useState<TableShape>(table.shape)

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
