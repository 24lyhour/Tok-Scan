import { Globe } from 'lucide-react'

import { type Locale, locales } from '@/shared/i18n/locales'
import { cn } from '@/shared/lib/utils'

/**
 * EN · ខ្មែរ · 中文 for guests — plain links (`?lang=`), so the choice works without JavaScript and
 * never changes the restaurant's own setting or the staff's language cookie.
 */
export function GuestLanguageBar({
     current,
     hrefFor,
     label,
}: {
     current: Locale
     /** The same page in another language */
     hrefFor: (locale: Locale) => string
     /** Accessible name, e.g. "Language" */
     label: string
}) {
     return (
          <nav
               aria-label={label}
               className="flex justify-end bg-white/90 px-3 py-2 backdrop-blur supports-[backdrop-filter]:bg-white/75"
          >
               <ul className="inline-flex items-center rounded-full border border-line bg-white p-0.5 text-xs font-semibold">
                    <li aria-hidden className="mx-1.5 text-ink-3">
                         <Globe className="size-3.5" />
                    </li>
                    {locales.map(({ code, short, nativeLabel, htmlLang }) => (
                         <li key={code}>
                              <a
                                   href={hrefFor(code)}
                                   lang={htmlLang}
                                   hrefLang={htmlLang}
                                   title={nativeLabel}
                                   aria-current={code === current ? 'true' : undefined}
                                   className={cn(
                                        'flex min-h-7 items-center rounded-full px-2.5',
                                        code === 'km' && 'font-khmer',
                                        code === 'zh' && 'font-zh',
                                        code === current
                                             ? 'bg-brand-50 text-brand-700'
                                             : 'text-ink-2 hover:text-ink',
                                   )}
                              >
                                   {short}
                              </a>
                         </li>
                    ))}
               </ul>
          </nav>
     )
}
