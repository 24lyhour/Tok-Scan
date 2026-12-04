'use client'

import { LockOpen } from 'lucide-react'
import { useState } from 'react'
import { Button } from 'react-aria-components'

import { useTranslations } from '@/i18n/client'
import { Field, inputClass } from '@/shared/components/form'
import { type ModalForm, TokScanFormModal } from '@/shared/components/tok-scan-modal'
import { Note } from '@/shared/components/ui/note'
import { formValues } from '@/shared/lib/validation'

import { DRAWER_LIMITS } from '../../collections/cash-drawers/constants'
import {
     OPEN_DRAWER_FIELDS,
     type OpenDrawerField,
     openDrawerSchema,
} from '../../validation/drawer.schema'
import { type BillingErrorCode, validate } from '../../validation/errors'
import { openCashDrawer } from '../actions'
import { PRIMARY } from './drawer-ui'

/**
 * "Open drawer": the cash already in it (the float) — dollars and Riel, each kept on its own — then
 * cash payments can be taken
 */
export function OpenDrawerButton() {
     const { m } = useTranslations('billing')
     const copy = m.drawer
     return (
          <TokScanFormModal
               title={copy.openTitle}
               placement="center"
               size="md"
               trigger={
                    <Button className={PRIMARY}>
                         <LockOpen aria-hidden className="size-4" />
                         {copy.open}
                    </Button>
               }
               action={openCashDrawer}
               validate={(data) => validate(openDrawerSchema, formValues(data))}
               fields={OPEN_DRAWER_FIELDS}
               submitLabel={copy.open}
               pendingLabel={copy.opening}
               successMessage={copy.opened}
               errorText={(code) => m.errors[code]}
          >
               {(form) => <FloatFields form={form} />}
          </TokScanFormModal>
     )
}

/**
 * The float, inside the open modal: dollars and Riel. A big dollar amount gets a warning — Riel
 * typed in the dollar field would make every count of the day wrong.
 */
function FloatFields({ form }: { form: ModalForm<OpenDrawerField, BillingErrorCode> }) {
     const copy = useTranslations('billing').m.drawer
     const [usd, setUsd] = useState('0')
     const big = Number(usd.replace(/,/g, '')) > DRAWER_LIMITS.floatWarn
     return (
          <div className="space-y-4">
               <Field
                    id={form.id('float')}
                    label={copy.float}
                    hint={copy.floatHint}
                    error={form.error('float')}
                    required
               >
                    <input
                         {...form.fieldProps('float')}
                         inputMode="decimal"
                         autoComplete="off"
                         required
                         value={usd}
                         onChange={(e) => {
                              setUsd(e.target.value)
                              form.clearError('float')
                         }}
                         className={`${inputClass} tabular`}
                    />
               </Field>
               {big && <Note>{copy.floatBig}</Note>}
               <Field id={form.id('floatKhr')} label={copy.floatKhr} error={form.error('floatKhr')}>
                    <input
                         {...form.fieldProps('floatKhr')}
                         inputMode="numeric"
                         autoComplete="off"
                         defaultValue="0"
                         onChange={() => form.clearError('floatKhr')}
                         className={`${inputClass} tabular`}
                    />
               </Field>
          </div>
     )
}
