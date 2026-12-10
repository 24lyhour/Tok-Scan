import { describe, expect, it } from 'vitest'

import { INVENTORY_LIMITS } from '../collections/inventories/constants'
import { validate } from './errors'
import { inventorySchema } from './inventory.schema'

describe('inventory form', () => {
     it('accepts a name (trimmed)', () => {
          const result = validate(inventorySchema, { name: '  Hello   world ' })
          expect(result.ok && result.data.name).toBe('Hello world')
     })
     it('needs a name, not too long', () => {
          expect(validate(inventorySchema, { name: ' ' })).toEqual({
               ok: false,
               fieldErrors: { name: 'required' },
          })
          expect(
               validate(inventorySchema, { name: 'x'.repeat(INVENTORY_LIMITS.name + 1) }),
          ).toEqual({ ok: false, fieldErrors: { name: 'tooLong' } })
     })
})
