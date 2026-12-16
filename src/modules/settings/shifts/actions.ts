'use server'

import { revalidatePath } from 'next/cache'

import { getWritableOrgContext } from '@/modules/tenancy'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formValues } from '@/shared/lib/validation'

import { type SettingsFormState, validate } from '../validation/errors'
import { type ShiftsField, shiftsSchema } from '../validation/shifts.schema'

/**
 * Save Shifts & accounting: the restaurant's shifts and account codes (organization), this branch's
 * shift mode, own shifts and cash drawer currencies (outlet). Owner / admin only, with the access rules on; the collections
 * check the shifts again (shiftProblem). New orders are filed with these shifts from now on.
 */
export async function saveShifts(
     _prev: SettingsFormState<ShiftsField>,
     formData: FormData,
): Promise<SettingsFormState<ShiftsField>> {
     const {
          payload,
          user,
          organization,
          outlet,
          canSetUp: canEdit,
     } = await getWritableOrgContext()
     if (!canEdit) return { status: 'error', formError: 'generic' }

     const result = validate(shiftsSchema, formValues(formData))
     if (!result.ok) return { status: 'error', fieldErrors: result.fieldErrors }
     const { organization: org, outlet: branch } = result.data

     try {
          await payload.update({
               collection: 'organizations',
               id: organization.id,
               data: org,
               user,
               overrideAccess: false,
          })
          await payload.update({
               collection: 'outlets',
               id: outlet.id,
               data: {
                    shiftMode: branch.shiftMode,
                    cashDrawer: branch.cashDrawer,
                    ...(branch.shifts ? { shifts: branch.shifts } : {}),
               },
               user,
               overrideAccess: false,
          })
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Shifts & accounting: saving failed' })
          return { status: 'error', formError: 'generic' }
     }

     revalidatePath(APP_ROUTES.settingsShifts)
     revalidatePath(APP_ROUTES.reports)
     return { status: 'idle' }
}
