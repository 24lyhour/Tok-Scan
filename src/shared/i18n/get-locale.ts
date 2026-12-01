import { cookies, headers } from 'next/headers'

import { defaultLocale, isLocale, LOCALE_COOKIE, LOCALE_HEADER, type Locale } from './locales'

/**
 * Server only: the page's language — the URL's (/km, /zh, via `src/proxy.ts`), else the visitor's
 * chosen language from the cookie, falling back to English.
 */
export async function getLocale(): Promise<Locale> {
     const fromUrl = (await headers()).get(LOCALE_HEADER)
     if (isLocale(fromUrl)) return fromUrl
     const value = (await cookies()).get(LOCALE_COOKIE)?.value
     return isLocale(value) ? value : defaultLocale
}
