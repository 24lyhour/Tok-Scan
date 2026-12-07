/**
 * About tok-scan DATA (decided 2026-12-07): one page that says plainly what tok-scan is — for
 * people, and for search engines and AI answers that confuse the name with similar apps. Words in
 * `guides.about` (src/i18n/<lang>/guides.ts); routes /about, /km/about, /zh/about.
 */
import { localizedPath, locales, type Locale } from '@/shared/i18n/locales'

export const ABOUT_PATH = '/about'

/** When the About page's text last changed (sitemap <lastmod>) */
export const ABOUT_UPDATED = '2026-12-07'

export const aboutPath = (locale: Locale) => localizedPath(ABOUT_PATH, locale)

/** The page in every language, for hreflang (x-default = English) */
export function aboutLanguages(): Record<string, string> {
     return {
          ...Object.fromEntries(locales.map((l) => [l.code, aboutPath(l.code)])),
          'x-default': aboutPath('en'),
     }
}
