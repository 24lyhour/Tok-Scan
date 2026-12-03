'use server'

import { revalidatePath } from 'next/cache'

import { getOrgContext } from '@/modules/tenancy'
import { formValues } from '@/shared/lib/validation'

import { type SettingsFormState, validate } from '../validation/errors'
import { type ServiceField, serviceSchema } from '../validation/service.schema'

/** Save this branch's Kitchen display switch. Owner / admin only, with the access rules on. */
export async function saveService(
     _prev: SettingsFormState<ServiceField>,
     formData: FormData,
): Promise<SettingsFormState<ServiceField>> {
     const { payload, user, outlet, canSetUp: canEdit } = await getOrgContext()
     if (!canEdit) return { status: 'error', formError: 'generic' }

     const result = validate(serviceSchema, formValues(formData))
     if (!result.ok) return { status: 'error', fieldErrors: result.fieldErrors }

     try {
          await payload.update({
               collection: 'outlets',
               id: outlet.id,
               data: { kitchenDisplay: result.data.kitchenDisplay },
               user,
               overrideAccess: false,
          })
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Kitchen & service settings: saving failed' })
          return { status: 'error', formError: 'generic' }
     }

     // The sidebar (Kitchen display item), the POS buttons and the kitchen board follow it
     revalidatePath('/', 'layout')
     return { status: 'idle' }
}
