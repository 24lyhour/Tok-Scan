'use server'

import { revalidatePath } from 'next/cache'
import { ValidationError } from 'payload'

import { planOf } from '@/modules/core'
import { getWritableOrgContext } from '@/modules/tenancy'
import { canUseMenuTemplate } from '@/modules/templates/rules'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formValues } from '@/shared/lib/validation'

import { type SettingsFormState, validate } from '../validation/errors'
import { type GuestMenuField, guestMenuSchema } from '../validation/guest-menu.schema'

/**
 * Save the guest menu defaults: design, first language, Riel prices. Owner / admin only; a
 * newly chosen design must be unlocked by the plan (the organizations collection checks it too).
 */
export async function saveGuestMenu(
     _prev: SettingsFormState<GuestMenuField>,
     formData: FormData,
): Promise<SettingsFormState<GuestMenuField>> {
     const { payload, user, organization, canSetUp: canEdit } = await getWritableOrgContext()
     if (!canEdit) return { status: 'error', formError: 'generic' }

     const result = validate(guestMenuSchema, formValues(formData))
     if (!result.ok) return { status: 'error', fieldErrors: result.fieldErrors }
     const data = result.data
     const changed = data.menuTemplate !== organization.menuTemplate
     if (changed && !canUseMenuTemplate(data.menuTemplate, planOf(organization))) {
          return { status: 'error', fieldErrors: { template: 'templateLocked' } }
     }

     try {
          await payload.update({
               collection: 'organizations',
               id: organization.id,
               data,
               user,
               overrideAccess: false,
          })
     } catch (error) {
          if (
               error instanceof ValidationError &&
               error.data.errors[0]?.message === 'templateLocked'
          ) {
               return { status: 'error', fieldErrors: { template: 'templateLocked' } }
          }
          payload.logger.error({ err: error, msg: 'Guest menu settings: saving failed' })
          return { status: 'error', formError: 'generic' }
     }

     revalidatePath(APP_ROUTES.settingsMenu)
     revalidatePath(APP_ROUTES.menuDesign)
     return { status: 'idle' }
}
