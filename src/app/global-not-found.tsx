import type { Metadata } from 'next'

import { getTranslations } from '@/i18n/server'
import { NotFoundView } from '@/shared/components/not-found/not-found-view'
import { fontClasses } from '@/shared/config/fonts'
import { getLocaleConfig } from '@/shared/i18n/locales'

import './(frontend)/styles.css'

export async function generateMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('common')
     return { title: `${m.notFound.title} · tok-scan`, robots: { index: false } }
}

/**
 * Any address that matches no page (e.g. "/staff-sign-in." with a full stop): tok-scan has two root
 * layouts (site and Payload), so Next.js needs this full page of its own (next.config:
 * experimental.globalNotFound) instead of its plain built-in 404.
 */
export default async function GlobalNotFound() {
     const { locale } = await getTranslations('common')
     return (
          <html lang={getLocaleConfig(locale).htmlLang} className={fontClasses}>
               {/* Browser extensions (e.g. WOT) inject attributes on <body> before React hydrates */}
               <body suppressHydrationWarning>
                    <NotFoundView />
               </body>
          </html>
     )
}
