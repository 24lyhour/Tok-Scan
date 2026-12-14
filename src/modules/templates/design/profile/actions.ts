'use server'

import { revalidatePath } from 'next/cache'

import { getWritableOrgContext } from '@/modules/tenancy'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formValues } from '@/shared/lib/validation'

import { type TemplateFormState, validate } from '../../validation/errors'
import {
     PROFILE_LIST_FIELDS,
     type ProfileField,
     profileSchema,
} from '../../validation/profile.schema'

/**
 * Save this branch's info on the guest menu: phone, address, opening hours and Wi-Fi. (Logo,
 * cover, description and social links: Settings → Restaurant profile.) Owner / admin only,
 * written with the access rules on.
 */
export async function saveProfile(
     _prev: TemplateFormState<ProfileField>,
     formData: FormData,
): Promise<TemplateFormState<ProfileField>> {
     const { payload, user, outlet, canEdit } = await getWritableOrgContext()
     if (!canEdit) return { status: 'error', formError: 'generic' }

     const result = validate(profileSchema, formValues(formData, PROFILE_LIST_FIELDS))
     if (!result.ok) return { status: 'error', fieldErrors: result.fieldErrors }

     try {
          await payload.update({
               collection: 'outlets',
               id: outlet.id,
               data: result.data,
               user,
               overrideAccess: false,
          })
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Branch info: saving failed' })
          return { status: 'error', formError: 'generic' }
     }

     revalidatePath(APP_ROUTES.menuDesign)
     return { status: 'idle' }
}
