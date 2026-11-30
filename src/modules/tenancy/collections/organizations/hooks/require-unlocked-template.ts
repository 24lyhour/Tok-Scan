import { type CollectionBeforeChangeHook, ValidationError } from 'payload'

import { isSuperAdmin, planOf } from '@/modules/core/payload'
import {
     canUseMenuTemplate,
     isMenuTemplateId,
     type TemplateErrorCode,
} from '@/modules/templates/rules'

/**
 * An owner may only choose a menu template their plan unlocks (free trial / Starter: the free
 * one; Growth and up: all). tok-scan staff may set any template (and the plan) in the console.
 */
export const requireUnlockedTemplate: CollectionBeforeChangeHook = ({ data, originalDoc, req }) => {
     const template = data.menuTemplate
     if (template === undefined || template === originalDoc?.menuTemplate) return data
     if (!req.user || isSuperAdmin(req.user)) return data
     const plan = planOf({ plan: data.plan ?? originalDoc?.plan })
     if (!isMenuTemplateId(template) || !canUseMenuTemplate(template, plan)) {
          const code: TemplateErrorCode = 'templateLocked'
          throw new ValidationError({ errors: [{ message: code, path: 'menuTemplate' }] })
     }
     return data
}
