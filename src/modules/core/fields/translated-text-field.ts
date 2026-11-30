import type { GroupField, TextareaField, TextField } from 'payload'

import { defaultLocale, locales } from '@/shared/i18n/locales'

/**
 * A `{ en, km, zh }` group for restaurant content (dish names, categories, options): one column
 * per language, English required when `required`, the rest optional. Languages come from the one
 * list in src/shared/i18n/locales.ts. Read it with `pickText()` (falls back to English).
 * Plain columns rather than Payload `localized`, so one form saves every language in one write.
 */
export function translatedTextField({
     name,
     required = false,
     maxLength,
     textarea = false,
}: {
     name: string
     required?: boolean
     maxLength: number
     textarea?: boolean
}): GroupField {
     return {
          name,
          type: 'group',
          // One column per language — typed, no cast
          fields: locales.map(({ code, label }): TextField | TextareaField => {
               const base = {
                    name: code,
                    label,
                    maxLength,
                    required: required && code === defaultLocale,
               }
               return textarea ? { ...base, type: 'textarea' } : { ...base, type: 'text' }
          }),
     }
}

/**
 * Payload's admin can only title a document by a top-level field, so a translated `name` gets a
 * read-only copy of its English text: `title`, filled on every save. Use with `useAsTitle: 'title'`.
 */
export function adminTitleField(from = 'name'): TextField {
     return {
          name: 'title',
          type: 'text',
          index: true,
          admin: { readOnly: true, description: 'English name (filled automatically)' },
          hooks: {
               beforeChange: [
                    ({ siblingData }) =>
                         (siblingData?.[from] as { en?: string } | undefined)?.en ?? undefined,
               ],
          },
     }
}
