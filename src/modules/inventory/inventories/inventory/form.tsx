'use client'

import { useTranslations } from '@/i18n/client'
import { Field, inputClass } from '@/shared/components/form'
import { TokScanFormModal } from '@/shared/components/tok-scan-modal'
import { formValues } from '@/shared/lib/validation'

import { INVENTORY_LIMITS } from '../../collections/inventories/constants'
import { validate } from '../../validation/errors'
import { INVENTORY_FIELDS, inventorySchema } from '../../validation/inventory.schema'
import { saveInventory } from './actions'

/** Add a inventory — the standard form drawer (right). */
export function InventoryFormModal({
     isOpen,
     onOpenChange,
}: {
     isOpen: boolean
     onOpenChange: (open: boolean) => void
}) {
     const { m } = useTranslations('inventory')
     const copy = m.form

     return (
          <TokScanFormModal
               title={copy.addTitle}
               isOpen={isOpen}
               onOpenChange={onOpenChange}
               action={saveInventory}
               validate={(data) => validate(inventorySchema, formValues(data))}
               fields={INVENTORY_FIELDS}
               submitLabel={copy.save}
               pendingLabel={copy.saving}
               errorText={(code) => m.errors[code]}
          >
               {(form) => (
                    <div className="space-y-4 pb-2">
                         <Field
                              id={form.id('name')}
                              label={copy.name}
                              error={form.error('name')}
                              required
                         >
                              <input
                                   {...form.fieldProps('name')}
                                   required
                                   autoFocus
                                   maxLength={INVENTORY_LIMITS.name}
                                   onChange={() => form.clearError('name')}
                                   className={inputClass}
                              />
                         </Field>
                    </div>
               )}
          </TokScanFormModal>
     )
}
