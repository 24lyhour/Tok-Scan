import { describe, expect, it } from 'vitest'

import { validate } from './errors'
import { guestMenuSchema } from './guest-menu.schema'

describe('guestMenuSchema', () => {
     it('maps the form to the organization fields', () => {
          expect(
               validate(guestMenuSchema, {
                    template: 'maison-luxe',
                    language: 'km',
                    showKhr: 'on',
               }),
          ).toEqual({
               ok: true,
               data: { menuTemplate: 'maison-luxe', menuLanguage: 'km', menuShowKhr: true },
          })
     })

     it('Riel prices are off when the switch is not sent', () => {
          const result = validate(guestMenuSchema, { template: 'pure-elegance', language: 'en' })
          expect(result.ok && result.data.menuShowKhr).toBe(false)
     })

     it('refuses an unknown design or language', () => {
          expect(validate(guestMenuSchema, { template: 'neon', language: 'fr' })).toMatchObject({
               ok: false,
               fieldErrors: { template: 'generic', language: 'generic' },
          })
     })
})
