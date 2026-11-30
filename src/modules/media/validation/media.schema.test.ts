import { describe, expect, it } from 'vitest'

import { validate } from './errors'
import { altFromFilename, mediaQuerySchema, mediaUploadSchema } from './media.schema'

describe('media library schemas', () => {
     it('list: trims the search; a bad page = page 1', () => {
          expect(mediaQuerySchema.parse({ q: '  amok ', page: 'x' })).toEqual({
               q: 'amok',
               page: 1,
          })
          expect(mediaQuerySchema.parse({ q: '', page: 3 })).toEqual({ q: '', page: 3 })
     })

     it('upload: an image is accepted; another file or no file is refused', () => {
          const png = new File(['x'], 'logo.png', { type: 'image/png' })
          const pdf = new File(['x'], 'menu.pdf', { type: 'application/pdf' })
          expect(validate(mediaUploadSchema, { file: png }).ok).toBe(true)
          expect(validate(mediaUploadSchema, { file: pdf })).toMatchObject({
               ok: false,
               fieldErrors: { file: 'photoType' },
          })
          expect(validate(mediaUploadSchema, { file: null }).ok).toBe(false)
     })

     it('upload: over 2 MB is refused', () => {
          const big = new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'big.jpg', {
               type: 'image/jpeg',
          })
          expect(validate(mediaUploadSchema, { file: big })).toMatchObject({
               ok: false,
               fieldErrors: { file: 'photoSize' },
          })
     })

     it('alt text from the file name', () => {
          expect(altFromFilename('Fish-Amok_2.jpg')).toBe('Fish Amok 2')
          expect(altFromFilename('.jpg')).toBe('Photo')
     })
})
