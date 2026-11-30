/**
 * Type tests (checked by `yarn typecheck` and vitest): the database shape Payload generates
 * (payload-types.ts) and the app's types must stay in step. Change one without the other and
 * these fail to compile.
 */
import { describe, expectTypeOf, it } from 'vitest'

import type { TranslatedText } from '@/shared/i18n/translated-text'

import type {
     Category,
     OptionChoice,
     OptionGroup,
     OptionType,
     Product,
     ProductBadge,
     ProductStatus,
} from '.'

describe('menu types match the database', () => {
     it('every translated name is { en, km?, zh? }', () => {
          expectTypeOf<Category['name']>().toEqualTypeOf<TranslatedText>()
          expectTypeOf<Product['name']>().toEqualTypeOf<TranslatedText>()
          expectTypeOf<OptionGroup['name']>().toEqualTypeOf<TranslatedText>()
          expectTypeOf<OptionChoice['name']>().toEqualTypeOf<TranslatedText>()
     })

     it('select fields use exactly the values in constants.ts', () => {
          expectTypeOf<Product['status']>().toEqualTypeOf<ProductStatus>()
          expectTypeOf<NonNullable<Product['badge']>>().toEqualTypeOf<ProductBadge>()
          expectTypeOf<OptionGroup['type']>().toEqualTypeOf<OptionType>()
     })
})
