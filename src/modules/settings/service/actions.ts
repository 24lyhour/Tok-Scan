'use server'

import { revalidatePath } from 'next/cache'

import { getWritableOrgContext } from '@/modules/tenancy'

import { serviceSwitchSchema } from '../validation/service.schema'

export type ServiceSwitchResult = { ok: true } | { ok: false }

/**
 * Saves one of this branch's switches (Kitchen & service, POS) the moment it is flipped (decided
 * 2026-12-04): only that field, so a page left open elsewhere can never put the other one back.
 * Owner / admin only, with the access rules on.
 */
export async function saveServiceSwitch(input: unknown): Promise<ServiceSwitchResult> {
     const { payload, user, outlet, canSetUp: canEdit } = await getWritableOrgContext()
     const parsed = serviceSwitchSchema.safeParse(input)
     if (!canEdit || !parsed.success) return { ok: false }
     const { field, on } = parsed.data

     try {
          await payload.update({
               collection: 'outlets',
               id: outlet.id,
               data: { [field]: on },
               user,
               overrideAccess: false,
          })
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Branch switch: saving failed' })
          return { ok: false }
     }

     // The sidebar (Kitchen display item), the POS (tables, buttons, printing, offline) and the
     // kitchen board follow it
     revalidatePath('/', 'layout')
     return { ok: true }
}
