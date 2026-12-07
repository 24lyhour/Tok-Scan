import type { MetadataRoute } from 'next'

import { APP_ROUTES, CONSOLE_ROUTES } from '@/shared/config/app-routes'
import { LOCALE_HOME_PATH, localeCodes } from '@/shared/i18n/locales'

import { ABOUT_UPDATED, aboutLanguages, aboutPath } from '../about/data'
import { LEGAL_PATHS } from '../landing/data'
import { GUIDE_IDS, GUIDES_UPDATED, guideLanguages, guidePath } from '../guides/data'
import { LEGAL_UPDATED } from '../legal/data'
import { siteUrl } from './brand'
import { HOME_LANGUAGES } from './home-metadata'

/** Private areas search engines must not crawl: the restaurant app, the console, guest QR pages */
const PRIVATE_PATHS = [
     '/admin',
     '/api',
     CONSOLE_ROUTES.home,
     APP_ROUTES.dashboard,
     APP_ROUTES.menu,
     APP_ROUTES.tables,
     APP_ROUTES.settings,
     '/onboarding',
     '/forgot-password',
     '/reset-password',
     // Guest QR menus belong to one restaurant's tables (secret key in the link)
     '/r/',
]

/**
 * When the public pages' content last changed — the sitemap's <lastmod>. Update it when you change
 * the landing or sign-up text: a date that never moves (or moves on every request) is ignored.
 */
const SITE_UPDATED = '2026-12-05'

type PublicPage = {
     path: string
     priority: number
     updated: string
     languages?: Record<string, string>
}

/** The public pages, for the sitemap (the home page in each language, linked by hreflang) */
const PUBLIC_PAGES: PublicPage[] = [
     { path: LOCALE_HOME_PATH.en, priority: 1, updated: SITE_UPDATED, languages: HOME_LANGUAGES },
     { path: LOCALE_HOME_PATH.km, priority: 0.9, updated: SITE_UPDATED, languages: HOME_LANGUAGES },
     { path: LOCALE_HOME_PATH.zh, priority: 0.9, updated: SITE_UPDATED, languages: HOME_LANGUAGES },
     // About tok-scan: in English, Khmer and Chinese, linked by hreflang
     ...localeCodes.map((locale) => ({
          path: aboutPath(locale),
          priority: locale === 'en' ? 0.8 : 0.7,
          updated: ABOUT_UPDATED,
          languages: aboutLanguages(),
     })),
     { path: '/signup', priority: 0.8, updated: SITE_UPDATED },
     { path: '/login', priority: 0.5, updated: SITE_UPDATED },
     // Guides (digital menu …): each in English, Khmer and Chinese, linked by hreflang
     ...GUIDE_IDS.flatMap((id) =>
          localeCodes.map((locale) => ({
               path: guidePath(id, locale),
               priority: locale === 'en' ? 0.8 : 0.7,
               updated: GUIDES_UPDATED,
               languages: guideLanguages(id),
          })),
     ),
     { path: LEGAL_PATHS.privacy, priority: 0.3, updated: LEGAL_UPDATED },
     { path: LEGAL_PATHS.terms, priority: 0.3, updated: LEGAL_UPDATED },
]

export function siteRobots(serverUrl: string): MetadataRoute.Robots {
     const url = siteUrl(serverUrl)
     return {
          rules: { userAgent: '*', allow: '/', disallow: PRIVATE_PATHS },
          sitemap: `${url}/sitemap.xml`,
          host: url,
     }
}

export function siteSitemap(serverUrl: string): MetadataRoute.Sitemap {
     const url = siteUrl(serverUrl)
     const absolute = (path: string) => `${url}${path === '/' ? '' : path}`
     return PUBLIC_PAGES.map((page) => ({
          url: absolute(page.path),
          lastModified: page.updated,
          changeFrequency: page.priority >= 0.5 ? 'weekly' : 'yearly',
          priority: page.priority,
          ...(page.languages
               ? {
                      alternates: {
                           languages: Object.fromEntries(
                                Object.entries(page.languages).map(([lang, path]) => [
                                     lang,
                                     absolute(path),
                                ]),
                           ),
                      },
                 }
               : {}),
     }))
}
