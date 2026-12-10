import { describe, expect, it } from 'vitest'

import { isInAppBrowser } from './in-app-browser'

describe('isInAppBrowser', () => {
     it('spots an app’s own browser', () => {
          expect(
               isInAppBrowser(
                    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/480.0]',
               ),
          ).toBe(true)
          expect(
               isInAppBrowser(
                    'Mozilla/5.0 (Linux; Android 14; Pixel 7 Build/AP2A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36',
               ),
          ).toBe(true)
     })

     it('leaves the phone’s own browser alone', () => {
          expect(
               isInAppBrowser(
                    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
               ),
          ).toBe(false)
          expect(
               isInAppBrowser(
                    'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36',
               ),
          ).toBe(false)
     })
})
