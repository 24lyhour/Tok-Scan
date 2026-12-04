import { describe, expect, it } from 'vitest'

import { deviceLabel } from './device-label'

describe('deviceLabel', () => {
     it('names the browser and the system', () => {
          expect(
               deviceLabel(
                    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
               ),
          ).toBe('Chrome · Mac')
          expect(
               deviceLabel(
                    'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
               ),
          ).toBe('Safari · iPad')
          expect(
               deviceLabel(
                    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 Edg/131.0',
               ),
          ).toBe('Edge · Windows')
          expect(
               deviceLabel(
                    'Mozilla/5.0 (Linux; Android 14; SM-X200) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
               ),
          ).toBe('Chrome · Android tablet')
     })

     it('falls back to "Browser"', () => {
          expect(deviceLabel(null)).toBe('Browser')
          expect(deviceLabel('curl/8.0')).toBe('Browser')
     })
})
