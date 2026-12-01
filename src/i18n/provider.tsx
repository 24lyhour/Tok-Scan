import type { ReactNode } from 'react'

import { getLocale } from '@/shared/i18n/get-locale'
import type { Locale } from '@/shared/i18n/locales'

import { I18nProvider } from './client'
import { getMessages, type Namespace } from './messages'

/**
 * Server component: sends ONLY the listed namespaces to the browser for client components.
 * - Root layout: <TranslationsProvider namespaces={['common']}>
 * - A page:      <TranslationsProvider namespaces={['auth']}>  (merges with `common`)
 * Server components don't need this — they call getTranslations() directly.
 * `locale`: a page in a language other than the visitor's (the guest menu's `?lang=`) — then list
 * `common` too, so shared components (modal "Close", toasts) speak the same language.
 */
export async function TranslationsProvider({
     namespaces,
     locale: pageLocale,
     children,
}: {
     namespaces: readonly Namespace[]
     locale?: Locale
     children: ReactNode
}) {
     const locale = pageLocale ?? (await getLocale())
     return (
          <I18nProvider locale={locale} messages={getMessages(locale, namespaces)}>
               {children}
          </I18nProvider>
     )
}
