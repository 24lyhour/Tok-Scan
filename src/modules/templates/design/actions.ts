'use server'

import { revalidatePath } from 'next/cache'
import { ValidationError } from 'payload'

import { planOf } from '@/modules/core'
import { getWritableOrgContext } from '@/modules/tenancy'
import { APP_ROUTES } from '@/shared/config/app-routes'

import { canUseMenuTemplate } from '../menu-templates/registry'
import { isTemplateErrorCode, type TemplateErrorCode } from '../validation/errors'
import { chooseTemplateSchema } from '../validation/template.schema'

export type ChooseTemplateResult = { ok: true } | { ok: false; error: TemplateErrorCode }

/**
 * Save the guest menu template. Owner / admin only, and only a template the plan unlocks (also
 * enforced by the organizations collection, so the API can't bypass it).
 */
export async function chooseMenuTemplate(template: string): Promise<ChooseTemplateResult> {
     const { payload, user, organization, canEdit } = await getWritableOrgContext()
     const input = chooseTemplateSchema.safeParse({ template })
     if (!canEdit || !input.success) return { ok: false, error: 'generic' }
     if (!canUseMenuTemplate(input.data.template, planOf(organization))) {
          return { ok: false, error: 'templateLocked' }
     }
     try {
          await payload.update({
               collection: 'organizations',
               id: organization.id,
               data: { menuTemplate: input.data.template },
               user,
               overrideAccess: false,
          })
     } catch (error) {
          const code = error instanceof ValidationError ? error.data.errors[0]?.message : undefined
          return { ok: false, error: isTemplateErrorCode(code) ? code : 'generic' }
     }
     revalidatePath(APP_ROUTES.menuDesign)
     return { ok: true }
}
