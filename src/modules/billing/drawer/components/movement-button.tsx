'use client'

import { ArrowDownUp } from 'lucide-react'
import { useState } from 'react'
import { Button } from 'react-aria-components'

import { useTranslations } from '@/i18n/client'
import type { DrawerCurrencies } from '@/modules/tenancy/rules'
import { ChoiceChips, Field, inputClass } from '@/shared/components/form'
import { TokScanFormModal } from '@/shared/components/tok-scan-modal'
import { formValues } from '@/shared/lib/validation'

import {
     CASH_CURRENCIES,
     type CashCurrency,
     MOVEMENT_KINDS,
     MOVEMENT_LIMITS,
     type MovementKind,
} from '../../collections/cash-movements/constants'
import { MOVEMENT_FIELDS, movementSchema } from '../../validation/drawer.schema'
import { validate } from '../../validation/errors'
import { addCashMovement } from '../actions'
import { SECONDARY } from './drawer-ui'

/**
 * "Pay in / out": cash put into the drawer or taken out — dollars or Riel — with the reason. Only
 * the currencies the drawer shows (decided 2026-12-16); with one, no choice to make.
 */
export function MovementButton({
     currencies,
}: {
     /** The drawer's currencies: the branch's, and one switched off that it still holds */
     currencies: DrawerCurrencies
}) {
     const { m } = useTranslations('billing')
     const copy = m.drawer
     const options = CASH_CURRENCIES.filter((c) => (c === 'USD' ? currencies.usd : currencies.khr))
     const [kind, setKind] = useState<MovementKind>('out')
     const [currency, setCurrency] = useState<CashCurrency>(options[0] ?? 'USD')
     return (
          <TokScanFormModal
               title={copy.moveTitle}
               placement="center"
               size="md"
               trigger={
                    <Button className={SECONDARY}>
                         <ArrowDownUp aria-hidden className="size-4" />
                         {copy.move}
                    </Button>
               }
               action={addCashMovement}
               validate={(data) => validate(movementSchema, formValues(data))}
               fields={MOVEMENT_FIELDS}
               submitLabel={copy.saveMove}
               pendingLabel={copy.savingMove}
               successMessage={copy.moved}
               errorText={(code) => m.errors[code]}
          >
               {(form) => (
                    <div className="space-y-4">
                         <Field id={form.id('kind')} label={copy.kind} required>
                              <ChoiceChips
                                   id={form.id('kind')}
                                   name="kind"
                                   label={copy.kind}
                                   options={MOVEMENT_KINDS.map((k) => ({
                                        value: k,
                                        label: copy.kinds[k],
                                   }))}
                                   value={kind}
                                   onChange={setKind}
                                   required
                              />
                         </Field>
                         {options.length > 1 ? (
                              <Field id={form.id('currency')} label={copy.currency} required>
                                   <ChoiceChips
                                        id={form.id('currency')}
                                        name="currency"
                                        label={copy.currency}
                                        options={options.map((c) => ({
                                             value: c,
                                             label: copy.currencies[c],
                                        }))}
                                        value={currency}
                                        onChange={(c) => {
                                             setCurrency(c)
                                             form.clearError('amount')
                                        }}
                                        required
                                   />
                              </Field>
                         ) : (
                              <input type="hidden" name="currency" value={currency} />
                         )}
                         <Field
                              id={form.id('amount')}
                              label={currency === 'KHR' ? copy.amountKhr : copy.amount}
                              error={form.error('amount')}
                              required
                         >
                              <input
                                   {...form.fieldProps('amount')}
                                   inputMode={currency === 'KHR' ? 'numeric' : 'decimal'}
                                   autoComplete="off"
                                   required
                                   onChange={() => form.clearError('amount')}
                                   className={`${inputClass} tabular`}
                              />
                         </Field>
                         <Field
                              id={form.id('reason')}
                              label={copy.reason}
                              error={form.error('reason')}
                              required
                         >
                              <input
                                   {...form.fieldProps('reason')}
                                   maxLength={MOVEMENT_LIMITS.reason}
                                   placeholder={copy.reasonPlaceholder}
                                   required
                                   onChange={() => form.clearError('reason')}
                                   className={inputClass}
                              />
                         </Field>
                    </div>
               )}
          </TokScanFormModal>
     )
}
