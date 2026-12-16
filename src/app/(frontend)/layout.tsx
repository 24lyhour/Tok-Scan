import type { Metadata, Viewport } from 'next'
import React from 'react'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { DevConsoleFilter } from '@/shared/components/dev-console-filter'
import { OfflineBar } from '@/shared/components/pwa/offline-bar'
import { ServiceWorkerRegistration } from '@/shared/components/pwa/service-worker-registration'
import { Toaster } from '@/shared/components/toast'
import { shareMetadata } from '@/modules/marketing'
import { COLORS } from '@/shared/config/colors'
import { fontClasses } from '@/shared/config/fonts'
import { getServerURL } from '@/shared/config/server-url'
import { getLocaleConfig } from '@/shared/i18n/locales'
import { INSTALL_PROMPT_SCRIPT } from '@/shared/pwa/install-prompt-script'
import { serviceWorkerEnabled, serviceWorkerVersion } from '@/shared/pwa/service-worker'

import './styles.css'

// Site-wide defaults in the visitor's language; pages override `title` / `description`.
export async function generateMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('common')
     return {
          ...staticMetadata,
          // Absolute URLs for link previews (og:image, og:url)
          metadataBase: new URL(getServerURL() || 'http://localhost:3000'),
          title: { default: m.meta.title, template: m.meta.titleTemplate },
          description: m.meta.description,
          ...shareMetadata({ title: m.meta.title, description: m.meta.description }),
     }
}

const staticMetadata: Metadata = {
     applicationName: 'tok-scan',
     // tok-scan logo tile — files in /public (generated from public/favicon.svg)
     icons: {
          icon: [
               { url: '/favicon.ico', sizes: '48x48' },
               { url: '/favicon.svg', type: 'image/svg+xml' },
          ],
          apple: { url: '/apple-touch-icon.png', sizes: '180x180' },
     },
     manifest: '/manifest.webmanifest',
     // Safari's own install (Mac: File → Add to Dock; iPhone / iPad: Add to Home Screen): its name
     // and its own window, like the manifest gives Chrome and Edge
     appleWebApp: { capable: true, title: 'tok·scan', statusBarStyle: 'default' },
}

export const viewport: Viewport = {
     themeColor: COLORS['brand-900'],
}

export default async function FrontendLayout({ children }: { children: React.ReactNode }) {
     const { locale } = await getTranslations('common')
     return (
          <html lang={getLocaleConfig(locale).htmlLang} className={fontClasses}>
               <head>
                    {/* Saves the browser's install offer before React starts (the "Install" button).
                        A plain <script>: the browser runs it while reading the page, before the
                        offer can come. next/script's beforeInteractive runs too late in the App
                        Router (tested). React's dev warning "Encountered a script tag" only shows
                        after the page is rebuilt in the browser (e.g. after a build error); a
                        reload clears it. */}
                    <script dangerouslySetInnerHTML={{ __html: INSTALL_PROMPT_SCRIPT }} />
                    {/* Scroll-reveal content must stay visible when JavaScript is off */}
                    <noscript
                         dangerouslySetInnerHTML={{
                              __html: '<style>[data-reveal],[data-count-up]{opacity:1!important;transform:none!important}</style>',
                         }}
                    />
               </head>
               {/* Browser extensions (e.g. WOT) inject attributes on <body> before React hydrates */}
               <body suppressHydrationWarning>
                    {/* Development only: hides the React DevTools extension's own console error */}
                    {process.env.NODE_ENV === 'development' && <DevConsoleFilter />}
                    {/* Only `common` here — each page adds its own namespaces */}
                    <TranslationsProvider namespaces={['common']}>
                         {children}
                         <Toaster />
                         <OfflineBar />
                    </TranslationsProvider>
                    {/* Offline page + saved app files (public/sw.js) */}
                    <ServiceWorkerRegistration
                         version={serviceWorkerVersion()}
                         enabled={serviceWorkerEnabled()}
                    />
               </body>
          </html>
     )
}
