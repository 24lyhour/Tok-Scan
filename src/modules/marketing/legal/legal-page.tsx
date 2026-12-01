import type { Metadata } from 'next'
import { Fragment } from 'react'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { COPYRIGHT_HOLDER, SUPPORT } from '@/shared/config/contact'
import { formatDate, interpolate } from '@/shared/i18n/format'
import { LOCALE_HOME_PATH } from '@/shared/i18n/locales'

import { CookieBanner, getConsent } from '../consent'
import { LEGAL_PATHS } from '../landing/data'
import { Container } from '../landing/components/primitives'
import { SiteFooter } from '../landing/components/sections'
import { SiteHeader } from '../landing/components/site-header'
import { shareMetadata } from '../share/metadata'
import { LEGAL_UPDATED, PRIVACY_SECTIONS, TERMS_SECTIONS, type LegalDoc } from './data'

/** A paragraph with `{owner}` filled in and `{telegram}` as a link to our Telegram. */
function Paragraph({ text }: { text: string }) {
     const parts = interpolate(text, { owner: COPYRIGHT_HOLDER }).split('{telegram}')
     return (
          <p>
               {parts.map((part, i) => (
                    <Fragment key={i}>
                         {i > 0 && (
                              <a
                                   href={SUPPORT.telegram}
                                   target="_blank"
                                   rel="noopener noreferrer"
                                   className="font-medium text-brand-700 underline underline-offset-2"
                              >
                                   {SUPPORT.telegramHandle}
                              </a>
                         )}
                         {part}
                    </Fragment>
               ))}
          </p>
     )
}

/** /privacy and /terms — plain-language legal pages, in the reader's language (guide footer). */
export async function LegalPage({ doc }: { doc: LegalDoc }) {
     const { m, locale } = await getTranslations('legal')
     const landing = (await getTranslations('landing', locale)).m
     const common = (await getTranslations('common', locale)).m
     const consent = await getConsent()
     const copy = m[doc]
     const sections =
          doc === 'privacy'
               ? PRIVACY_SECTIONS.map((id) => ({ id, ...m.privacy.sections[id] }))
               : TERMS_SECTIONS.map((id) => ({ id, ...m.terms.sections[id] }))
     const home = LOCALE_HOME_PATH[locale]

     return (
          // Client components below read these namespaces (header, cookie banner)
          <TranslationsProvider namespaces={['landing', 'consent']}>
               <a
                    href="#main"
                    className="sr-only z-50 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-ink focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
               >
                    {common.skipToContent}
               </a>
               <SiteHeader home={home} />
               <main id="main" className="bg-paper py-14 sm:py-20">
                    <Container className="max-w-3xl">
                         <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">
                              {copy.title}
                         </h1>
                         <p className="mt-3 text-sm text-ink-3">
                              {interpolate(m.updated, { date: formatDate(LEGAL_UPDATED, locale) })}
                         </p>
                         <p className="mt-6 text-base text-pretty text-ink-2 sm:text-lg">
                              {copy.intro}
                         </p>

                         {/* Table of contents */}
                         <nav
                              aria-label={copy.title}
                              className="mt-8 rounded-2xl border border-line bg-white p-5"
                         >
                              <ol className="grid list-decimal gap-1.5 pl-5 text-sm text-ink-2 sm:grid-cols-2">
                                   {sections.map((s) => (
                                        <li key={s.id}>
                                             <a
                                                  href={`#${s.id}`}
                                                  className="hover:text-brand-700 hover:underline"
                                             >
                                                  {s.title}
                                             </a>
                                        </li>
                                   ))}
                              </ol>
                         </nav>

                         <div className="mt-10 space-y-10">
                              {sections.map((s, i) => (
                                   <section
                                        key={s.id}
                                        id={s.id}
                                        aria-labelledby={`${s.id}-title`}
                                        className="scroll-mt-24"
                                   >
                                        <h2
                                             id={`${s.id}-title`}
                                             className="text-xl font-semibold text-ink"
                                        >
                                             {i + 1}. {s.title}
                                        </h2>
                                        <div className="mt-3 space-y-3 text-base leading-relaxed text-ink-2">
                                             {s.body.map((text, j) => (
                                                  <Paragraph key={j} text={text} />
                                             ))}
                                        </div>
                                   </section>
                              ))}
                         </div>

                         <p className="mt-12 border-t border-line pt-6 text-sm text-ink-2">
                              {m.contactLabel}{' '}
                              <a
                                   href={SUPPORT.telegram}
                                   target="_blank"
                                   rel="noopener noreferrer"
                                   className="font-medium text-brand-700 underline underline-offset-2"
                              >
                                   {SUPPORT.telegramHandle}
                              </a>
                         </p>
                    </Container>
               </main>
               <SiteFooter m={landing.footer} home={home} locale={locale} />
               <CookieBanner initial={consent} />
          </TranslationsProvider>
     )
}

/** Metadata of a legal page: title, description, one canonical URL, the share card. */
export async function legalMetadata(doc: LegalDoc): Promise<Metadata> {
     const { m } = await getTranslations('legal')
     const { metaTitle: title, metaDescription: description } = m[doc]
     const path = LEGAL_PATHS[doc]
     return {
          title,
          description,
          alternates: { canonical: path },
          ...shareMetadata({ title, description, path }),
     }
}
