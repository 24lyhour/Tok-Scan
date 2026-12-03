'use client'

import { LockOpen } from 'lucide-react'
import { Button } from 'react-aria-components'

import { useTranslations } from '@/i18n/client'
import { Field, inputClass } from '@/shared/components/form'
import { TokScanFormModal } from '@/shared/components/tok-scan-modal'
import { formValues } from '@/shared/lib/validation'

import { OPEN_DRAWER_FIELDS, openDrawerSchema } from '../../validation/drawer.schema'
import { validate } from '../../validation/errors'
import { openCashDrawer } from '../actions'
import { PRIMARY } from './drawer-ui'

/** "Open drawer": the cash already in it (the float), then cash payments can be taken */
export function OpenDrawerButton() {
     const { m } = useTranslations('billing')
     const copy = m.drawer
     return (
          <TokScanFormModal
               title={copy.openTitle}
               placement="center"
               size="sm"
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
               {(form) => (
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
                              defaultValue="0"
                              required
                              onChange={() => form.clearError('float')}
                              className={`${inputClass} tabular`}
                         />
                    </Field>
               )}
          </TokScanFormModal>
     )
}
