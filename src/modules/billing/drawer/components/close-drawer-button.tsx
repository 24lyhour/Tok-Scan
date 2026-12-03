'use client'

import { Lock } from 'lucide-react'
import { useState } from 'react'
import { Button } from 'react-aria-components'

import { useTranslations } from '@/i18n/client'
import { Field, inputClass } from '@/shared/components/form'
import { type ModalForm, TokScanFormModal } from '@/shared/components/tok-scan-modal'
import { formValues } from '@/shared/lib/validation'
import { cn } from '@/shared/lib/utils'

import { DRAWER_LIMITS } from '../../collections/cash-drawers/constants'
import type { CashCurrency } from '../../collections/cash-movements/constants'
import { cashDifference, differenceKind } from '../../logic/drawer'
import {
     CLOSE_DRAWER_FIELDS,
     type CloseDrawerField,
     closeDrawerSchema,
} from '../../validation/drawer.schema'
import { type BillingErrorCode, validate } from '../../validation/errors'
import { closeCashDrawer } from '../actions'
import { DIFFERENCE_TONE, money, PRIMARY, signedMoney } from './drawer-ui'

/**
 * "Close drawer": count the dollars and the Riel. Each is checked against what that currency
 * should be (decision 2026-12-03: never mixed at the rate) and shows live — Even, Over or Short,
 * e.g. "Dollars short −$1.00 · Riel even". A difference in either needs a note.
 */
export function CloseDrawerButton({
     drawerId,
     expected,
}: {
     drawerId: number
     /** What should be in it: dollars, Riel */
     expected: { usd: number; khr: number }
}) {
     const { m } = useTranslations('billing')
     const copy = m.drawer
     return (
          <TokScanFormModal
               title={copy.closeTitle}
               description={copy.closeBody}
               placement="center"
               size="sm"
               trigger={
                    <Button className={PRIMARY}>
                         <Lock aria-hidden className="size-4" />
                         {copy.close}
                    </Button>
               }
               action={closeCashDrawer}
               validate={(data) => validate(closeDrawerSchema, formValues(data))}
               fields={CLOSE_DRAWER_FIELDS}
               submitLabel={copy.close}
               pendingLabel={copy.closing}
               successMessage={copy.closedToast}
               errorText={(code) => m.errors[code]}
          >
               {(form) => <CountFields form={form} drawerId={drawerId} expected={expected} />}
          </TokScanFormModal>
     )
}

const amountOf = (text: string) => {
     const n = Number(text.replace(/,/g, ''))
     return Number.isFinite(n) && n >= 0 ? n : 0
}

/** The count, inside the open modal: every opening starts from an empty count */
function CountFields({
     form,
     drawerId,
     expected,
}: {
     form: ModalForm<CloseDrawerField, BillingErrorCode>
     drawerId: number
     expected: { usd: number; khr: number }
}) {
     const copy = useTranslations('billing').m.drawer
     const [usd, setUsd] = useState('')
     const [khr, setKhr] = useState('')
     const difference = cashDifference(amountOf(usd), expected.usd)
     const differenceKhr = cashDifference(amountOf(khr), expected.khr, 'KHR')
     const counting = usd.trim() !== '' || khr.trim() !== ''

     const countField = (
          name: 'countedUsd' | 'countedKhr',
          value: string,
          set: (v: string) => void,
     ) => (
          <Field
               id={form.id(name)}
               label={name === 'countedUsd' ? copy.countedUsd : copy.countedKhr}
               error={form.error(name)}
               required={name === 'countedUsd'}
          >
               <input
                    {...form.fieldProps(name)}
                    inputMode={name === 'countedUsd' ? 'decimal' : 'numeric'}
                    autoComplete="off"
                    required={name === 'countedUsd'}
                    placeholder="0"
                    value={value}
                    onChange={(e) => {
                         set(e.target.value)
                         form.clearError(name)
                    }}
                    className={`${inputClass} tabular`}
               />
          </Field>
     )

     return (
          <div className="space-y-4">
               <input type="hidden" name="drawerId" value={drawerId} />
               {countField('countedUsd', usd, setUsd)}
               {countField('countedKhr', khr, setKhr)}
               <table aria-label={copy.difference} className="tabular w-full text-sm">
                    <thead>
                         <tr className="text-left text-xs text-ink-3">
                              <th className="py-1 font-medium">
                                   <span className="sr-only">{copy.currency}</span>
                              </th>
                              <th className="py-1 text-right font-medium">{copy.expected}</th>
                              <th className="py-1 text-right font-medium">{copy.counted}</th>
                              <th className="py-1 pl-3 font-medium">{copy.difference}</th>
                         </tr>
                    </thead>
                    <tbody aria-live="polite">
                         <CountRow
                              currency="USD"
                              label={copy.dollars}
                              expected={expected.usd}
                              counted={amountOf(usd)}
                              difference={difference}
                         />
                         <CountRow
                              currency="KHR"
                              label={copy.riel}
                              expected={expected.khr}
                              counted={amountOf(khr)}
                              difference={differenceKhr}
                         />
                    </tbody>
               </table>
               <Field
                    id={form.id('note')}
                    label={copy.note}
                    error={form.error('note')}
                    required={counting && (difference !== 0 || differenceKhr !== 0)}
               >
                    <textarea
                         {...form.fieldProps('note')}
                         rows={2}
                         maxLength={DRAWER_LIMITS.note}
                         placeholder={copy.notePlaceholder}
                         onChange={() => form.clearError('note')}
                         className={cn(inputClass, 'h-auto py-2.5')}
                    />
               </Field>
          </div>
     )
}

/** One currency: expected, counted, then Even / Over / Short with the difference */
function CountRow({
     currency,
     label,
     expected,
     counted,
     difference,
}: {
     currency: CashCurrency
     label: string
     expected: number
     counted: number
     difference: number
}) {
     const copy = useTranslations('billing').m.drawer
     const kind = differenceKind(difference)
     return (
          <tr className="border-t border-line">
               <th scope="row" className="py-2 text-left font-medium text-ink">
                    {label}
               </th>
               <td className="py-2 text-right text-ink-2">{money(expected, currency)}</td>
               <td className="py-2 text-right text-ink">{money(counted, currency)}</td>
               <td className="py-2 pl-3">
                    <span
                         className={cn(
                              'inline-block rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap',
                              DIFFERENCE_TONE[kind],
                         )}
                    >
                         {copy.diff[kind]}
                         {difference !== 0 && ` ${signedMoney(difference, currency)}`}
                    </span>
               </td>
          </tr>
     )
}
