import type { MetadataRoute } from 'next'

import { APP_ROUTES, CONSOLE_ROUTES } from '@/shared/config/app-routes'

import { siteUrl } from './brand'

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

/** The public pages, for the sitemap */
const PUBLIC_PAGES: { path: string; priority: number }[] = [
     { path: '/', priority: 1 },
     { path: '/signup', priority: 0.8 },
     { path: '/login', priority: 0.5 },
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
     return PUBLIC_PAGES.map((page) => ({
          url: `${url}${page.path === '/' ? '' : page.path}`,
          lastModified: new Date(),
          changeFrequency: 'weekly',
          priority: page.priority,
     }))
}
