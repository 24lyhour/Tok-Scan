import { describe, expect, it } from 'vitest'

import { LOCALE_HOME_PATH, localeOfPath, localizedPath } from './locales'

describe('localizedPath', () => {
     it('English has no prefix; Khmer and Chinese do', () => {
          expect(localizedPath('/digital-menu-cambodia', 'en')).toBe('/digital-menu-cambodia')
          expect(localizedPath('/digital-menu-cambodia', 'km')).toBe('/km/digital-menu-cambodia')
          expect(localizedPath('/digital-menu-cambodia', 'zh')).toBe('/zh/digital-menu-cambodia')
     })
     it('the home page matches LOCALE_HOME_PATH', () => {
          for (const locale of ['en', 'km', 'zh'] as const) {
               expect(localizedPath('/', locale)).toBe(LOCALE_HOME_PATH[locale])
          }
     })
})

describe('localeOfPath', () => {
     it('reads the language from the first part of the URL', () => {
          expect(localeOfPath('/km')).toBe('km')
          expect(localeOfPath('/zh/digital-menu-cambodia')).toBe('zh')
     })
     it('no prefix, English or something else: null', () => {
          expect(localeOfPath('/')).toBeNull()
          expect(localeOfPath('/digital-menu-cambodia')).toBeNull()
          expect(localeOfPath('/en/x')).toBeNull()
          expect(localeOfPath('/kmart')).toBeNull()
     })
})
