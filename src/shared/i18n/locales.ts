/**
 * THE language list for tok-scan — used by the website, the Payload content locales and the admin.
 * Add a language here once; TypeScript then lists every place that needs its translations.
 *
 * Plain data, no server imports: safe in client components.
 */
export const locales = [
     {
          code: 'en',
          label: 'English',
          /** The language's own name — what a language picker should show */
          nativeLabel: 'English',
          /** Compact label for the EN / ខ្មែរ / 中文 switch */
          short: 'EN',
          /** BCP 47 tag for Intl (numbers, plurals, dates) */
          intl: 'en-US',
          /** <html lang> value */
          htmlLang: 'en',
          /** Cloudflare Turnstile widget language */
          turnstile: 'en',
     },
     {
          code: 'km',
          label: 'Khmer',
          nativeLabel: 'ខ្មែរ',
          short: 'ខ្មែរ',
          intl: 'km-KH',
          htmlLang: 'km',
          // Turnstile has no Khmer UI yet — follow the browser language
          turnstile: 'auto',
     },
     {
          code: 'zh',
          label: 'Chinese',
          nativeLabel: '中文',
          short: '中文',
          intl: 'zh-CN',
          htmlLang: 'zh-Hans',
          turnstile: 'zh-cn',
     },
] as const

export type LocaleConfig = (typeof locales)[number]
export type Locale = LocaleConfig['code']

export const localeCodes: readonly Locale[] = locales.map((l) => l.code)

export const defaultLocale: Locale = 'en'

/** Cookie holding the visitor's chosen language (set by the language switch). */
export const LOCALE_COOKIE = 'tok-locale'

/**
 * Request header set by `src/proxy.ts` on the language URLs (/km, /zh): the URL's language wins
 * over the cookie, so search engines (no cookies) see the Khmer and Chinese pages.
 */
export const LOCALE_HEADER = 'x-tok-locale'

/** The home page in each language — real URLs Google can index (hreflang) */
export const LOCALE_HOME_PATH: Record<Locale, string> = { en: '/', km: '/km', zh: '/zh' }

/**
 * A public page's URL in a language — English has no prefix, Khmer and Chinese do:
 *   localizedPath('/digital-menu-cambodia', 'km') → '/km/digital-menu-cambodia'
 *   localizedPath('/', 'zh') → '/zh'
 */
export function localizedPath(path: string, locale: Locale): string {
     if (locale === defaultLocale) return path
     return path === '/' ? `/${locale}` : `/${locale}${path}`
}

/** The language a public URL is written in (/km/…, /zh/…); null = no language prefix */
export function localeOfPath(pathname: string): Locale | null {
     const first = pathname.split('/')[1]
     return first && first !== defaultLocale && isLocale(first) ? first : null
}

export function isLocale(value: unknown): value is Locale {
     return typeof value === 'string' && (localeCodes as readonly string[]).includes(value)
}

export function getLocaleConfig(code: Locale): LocaleConfig {
     return locales.find((l) => l.code === code) ?? locales[0]
}

/** A translated bundle must provide every locale — a missing language is a type error. */
export type Translations<T> = Record<Locale, T>
