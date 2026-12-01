import type { Metadata } from 'next'

import { getTranslations } from '@/i18n/server'
import { LOCALE_HOME_PATH, type Locale } from '@/shared/i18n/locales'

import { shareMetadata } from '../share/metadata'

/** Open Graph locale codes */
const OG_LOCALE: Record<Locale, string> = { en: 'en_US', km: 'km_KH', zh: 'zh_CN' }

/** The home page in every language, for hreflang (x-default = English) */
export const HOME_LANGUAGES = {
     en: LOCALE_HOME_PATH.en,
     km: LOCALE_HOME_PATH.km,
     zh: LOCALE_HOME_PATH.zh,
     'x-default': LOCALE_HOME_PATH.en,
}

/**
 * Metadata of the home page at `path` (/, /km or /zh): title + description in the page's language,
 * its canonical URL, hreflang links to the other languages, and the share card.
 */
export async function homeMetadata(path: string): Promise<Metadata> {
     const { m, locale } = await getTranslations('landing')
     const { title, description } = m.meta
     const share = shareMetadata({ title, description, path })
     return {
          title: { absolute: title },
          description,
          alternates: { canonical: path, languages: HOME_LANGUAGES },
          ...share,
          openGraph: {
               ...share.openGraph,
               locale: OG_LOCALE[locale],
               alternateLocale: Object.values(OG_LOCALE).filter((l) => l !== OG_LOCALE[locale]),
          },
     }
}
