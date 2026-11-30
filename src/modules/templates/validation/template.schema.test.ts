import { describe, expect, it } from 'vitest'

import { validate } from './errors'
import { chooseTemplateSchema } from './template.schema'

describe('chooseTemplateSchema', () => {
     it('accepts one of the 6 templates only', () => {
          expect(validate(chooseTemplateSchema, { template: 'urban-bites' })).toEqual({
               ok: true,
               data: { template: 'urban-bites' },
          })
          expect(validate(chooseTemplateSchema, { template: 'made-up' })).toMatchObject({
               ok: false,
               fieldErrors: { template: 'generic' },
          })
     })
})
