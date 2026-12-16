'use client'

import { Globe } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTransition } from 'react'

import { useTranslations } from '@/i18n/client'
import { LOCALE_COOKIE, locales, type Locale } from '@/shared/i18n/locales'
import { cn } from '@/shared/lib/utils'

/** Remember the reader's language for a year (read on the server by getLocale). */
export function saveLocale(locale: Locale) {
     document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=31536000; samesite=lax`
}

/** This page's own URL in a language, from its `<link rel="alternate" hreflang>` (null = none) */
function languageUrl(locale: Locale): string | null {
     const link = document.querySelector<HTMLLinkElement>(
          `link[rel="alternate"][hreflang="${locale}"]`,
     )
     // Only the path: stay on this site (the links hold the public domain)
     return link ? new URL(link.href).pathname : null
}

/**
 * EN / ខ្មែរ / 中文 switch — saves the choice in a cookie and re-renders the page on the server. On
 * the home page it moves to that language's own URL (/, /km, /zh), which search engines index.
 */
export function LanguageToggle({ className }: { className?: string }) {
     const { locale, t } = useTranslations('common')
     const router = useRouter()
     const [pending, startTransition] = useTransition()

     const choose = (next: Locale) => {
          if (next === locale) return
          saveLocale(next)
          // A page with its own URL per language (home, digital menu… — its hreflang links): load
          // that URL in full, so the whole page (incl. <html lang>) switches. Elsewhere (sign-up,
          // the app): re-render on the server with the cookie.
          const url = languageUrl(next)
          if (url) window.location.assign(url)
          else startTransition(() => router.refresh())
     }

     return (
          <div
               role="group"
               aria-label={t('language')}
               aria-busy={pending}
               className={cn(
                    'inline-flex shrink-0 items-center rounded-full border border-line bg-white p-0.5 text-xs font-semibold whitespace-nowrap',
                    pending && 'opacity-70',
                    className,
               )}
          >
               <Globe aria-hidden className="mx-1.5 size-3.5 text-ink-3" />
               {locales.map(({ code: l, short, nativeLabel }) => {
                    const active = l === locale
                    return (
                         <button
                              key={l}
                              type="button"
                              lang={l}
                              title={nativeLabel}
                              aria-pressed={active}
                              onClick={() => choose(l)}
                              className={cn(
                                   'min-h-7 rounded-full px-2.5 transition-colors duration-120',
                                   l === 'km' && 'font-khmer',
                                   l === 'zh' && 'font-zh',
                                   active
                                        ? 'bg-brand-50 text-brand-700'
                                        : 'text-ink-3 hover:text-ink',
                              )}
                         >
                              {short}
                         </button>
                    )
               })}
          </div>
     )
}
