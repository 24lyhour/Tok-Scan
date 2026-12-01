'use client'

import { useTranslations } from '@/i18n/client'
import { LOCALE_HOME_PATH, locales } from '@/shared/i18n/locales'
import { cn } from '@/shared/lib/utils'

import { saveLocale } from './language-toggle'

/**
 * English · ខ្មែរ · 中文 as real links to the home page in each language (/, /km, /zh), so search
 * engines can follow them. A click also saves the choice, so `/` shows English to a Khmer reader.
 */
export function LanguageLinks({ className }: { className?: string }) {
     const { locale, t } = useTranslations('common')

     return (
          <nav aria-label={t('language')} className={className}>
               <ul className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    {locales.map(({ code, nativeLabel, htmlLang }) => (
                         <li key={code}>
                              <a
                                   href={LOCALE_HOME_PATH[code]}
                                   hrefLang={htmlLang}
                                   lang={htmlLang}
                                   aria-current={code === locale ? 'page' : undefined}
                                   onClick={() => saveLocale(code)}
                                   className={cn(
                                        'transition-colors hover:text-white',
                                        code === 'km' && 'font-khmer',
                                        code === 'zh' && 'font-zh',
                                        code === locale && 'text-white',
                                   )}
                              >
                                   {nativeLabel}
                              </a>
                         </li>
                    ))}
               </ul>
          </nav>
     )
}
