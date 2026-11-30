/** Choose the guest menu template — Zod schema for the server action. */
import { z } from 'zod'

import type { SchemaField } from '@/shared/lib/validation'

import { MENU_TEMPLATE_IDS } from '../menu-templates/registry'

export const chooseTemplateSchema = z.object({ template: z.enum(MENU_TEMPLATE_IDS, 'generic') })

export type ChooseTemplateField = SchemaField<typeof chooseTemplateSchema>
export type ChooseTemplateInput = z.output<typeof chooseTemplateSchema>
