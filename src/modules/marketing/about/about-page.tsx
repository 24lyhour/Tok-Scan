import { Check, ChevronRight, MessageCircle } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { getServerURL } from '@/shared/config/server-url'
import { SUPPORT } from '@/shared/config/contact'
import { formatMoney, interpolate } from '@/shared/i18n/format'
import { LOCALE_HOME_PATH, type Locale } from '@/shared/i18n/locales'

import { CookieBanner, getConsent } from '../consent'
import { featureIds, links, startingPrice } from '../landing/data'
import { Container, CtaLink } from '../landing/components/primitives'
import { SiteFooter } from '../landing/components/sections'
import { SiteHeader } from '../landing/components/site-header'
import { siteUrl } from '../seo/brand'
import { breadcrumbStructuredData, StructuredData } from '../seo/structured-data'
import { shareMetadata } from '../share/metadata'
import { SHARE_IMAGE_ALT, SHARE_IMAGE_SIZE } from '../share/share-image'
import { aboutLanguages, aboutPath } from './data'

/** Open Graph locale codes */
const OG_LOCALE: Record<Locale, string> = { en: 'en_US', km: 'km_KH', zh: 'zh_CN' }
/** The share picture's fixed address (src/app/(frontend)/share-image) */
const SHARE_IMAGE_PATH = '/share-image'

/** Metadata of the About page in the page's language (its URL says which: /about, /km/about …) */
export async function aboutMetadata(): Promise<Metadata> {
     const { m, locale } = await getTranslations('guides')
     const { title, description } = m.about.meta
     const path = aboutPath(locale)
     const share = shareMetadata({ title, description, path })
     return {
          title: { absolute: title },
          description,
          alternates: { canonical: path, languages: aboutLanguages() },
          ...share,
          openGraph: {
               ...share.openGraph,
               locale: OG_LOCALE[locale],
               images: [{ url: SHARE_IMAGE_PATH, ...SHARE_IMAGE_SIZE, alt: SHARE_IMAGE_ALT }],
          },
          twitter: { ...share.twitter, images: [SHARE_IMAGE_PATH] },
     }
}

/**
 * /about — what tok-scan is, in one sentence first (the line search engines and AI answers quote),
 * then what it does (the home page's feature cards), who it is for, the key facts, and how to reach
 * the team. Structured data: an AboutPage about the tok-scan organization, and the breadcrumb.
 */
export async function AboutPage() {
     const { m, locale } = await getTranslations('guides')
     const landing = (await getTranslations('landing', locale)).m
     const common = (await getTranslations('common', locale)).m
     const consent = await getConsent()
     const a = m.about
     const home = LOCALE_HOME_PATH[locale]
     const url = siteUrl(getServerURL())
     const absolute = (path: string) => `${url}${path === '/' ? '' : path}`
     const price = formatMoney(startingPrice)

     return (
          <TranslationsProvider namespaces={['landing', 'consent']}>
               <a
                    href="#main"
                    className="sr-only z-50 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-ink focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
               >
                    {common.skipToContent}
               </a>
               <SiteHeader home={home} />
               <StructuredData
                    data={{
                         '@context': 'https://schema.org',
                         '@type': 'AboutPage',
                         name: a.meta.title,
                         description: a.intro,
                         url: absolute(aboutPath(locale)),
                         inLanguage: locale,
                         mainEntity: { '@id': `${url}/#organization` },
                    }}
               />
               <StructuredData
                    data={breadcrumbStructuredData([
                         { name: m.home, url: absolute(home) },
                         { name: a.breadcrumb, url: absolute(aboutPath(locale)) },
                    ])}
               />

               <main id="main">
                    <section aria-labelledby="about-title" className="bg-brand-900 text-white">
                         <Container className="py-14 sm:py-20">
                              <nav aria-label="Breadcrumb" className="text-sm text-white/60">
                                   <ol className="flex flex-wrap items-center gap-1.5">
                                        <li>
                                             <Link href={home} className="hover:text-white">
                                                  {m.home}
                                             </Link>
                                        </li>
                                        <li aria-hidden>
                                             <ChevronRight className="size-3.5" />
                                        </li>
                                        <li aria-current="page" className="text-white/90">
                                             {a.breadcrumb}
                                        </li>
                                   </ol>
                              </nav>
                              <h1
                                   id="about-title"
                                   className="mt-6 max-w-3xl text-4xl font-bold tracking-[-0.03em] text-balance sm:text-5xl"
                              >
                                   {a.title}
                              </h1>
                              {/* The definition: the one sentence that says what tok-scan is */}
                              <p className="mt-5 max-w-3xl text-lg text-pretty text-white/80">
                                   {a.intro}
                              </p>
                         </Container>
                    </section>

                    {/* What it does: the same cards as the home page's Features */}
                    <section aria-labelledby="about-what" className="py-16 sm:py-20">
                         <Container>
                              <h2
                                   id="about-what"
                                   className="text-3xl font-bold tracking-tight text-ink"
                              >
                                   {a.whatTitle}
                              </h2>
                              <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                   {featureIds.map((id) => (
                                        <li
                                             key={id}
                                             className="rounded-2xl border border-line bg-white p-5"
                                        >
                                             <h3 className="font-semibold text-ink">
                                                  {landing.features.items[id].title}
                                             </h3>
                                             <p className="mt-2 text-sm leading-relaxed text-ink-2">
                                                  {landing.features.items[id].body}
                                             </p>
                                        </li>
                                   ))}
                              </ul>
                         </Container>
                    </section>

                    <section aria-labelledby="about-who" className="bg-paper py-16 sm:py-20">
                         <Container className="grid gap-10 lg:grid-cols-2">
                              <div>
                                   <h2
                                        id="about-who"
                                        className="text-3xl font-bold tracking-tight text-ink"
                                   >
                                        {a.whoTitle}
                                   </h2>
                                   <ul className="mt-6 space-y-3">
                                        {a.who.map((line) => (
                                             <li key={line} className="flex gap-3 text-ink">
                                                  <Check
                                                       aria-hidden
                                                       className="mt-1 size-4 shrink-0 text-brand-500"
                                                  />
                                                  {line}
                                             </li>
                                        ))}
                                   </ul>
                              </div>
                              <div>
                                   <h2 className="text-3xl font-bold tracking-tight text-ink">
                                        {a.factsTitle}
                                   </h2>
                                   <dl className="mt-6 divide-y divide-line rounded-2xl border border-line bg-white">
                                        {a.facts.map((fact) => (
                                             <div
                                                  key={fact.label}
                                                  className="grid grid-cols-[9rem_1fr] gap-4 px-5 py-3 text-sm"
                                             >
                                                  <dt className="font-medium text-ink-3">
                                                       {fact.label}
                                                  </dt>
                                                  <dd className="text-ink">
                                                       {interpolate(fact.value, { price })}
                                                  </dd>
                                             </div>
                                        ))}
                                   </dl>
                              </div>
                         </Container>
                    </section>

                    <section aria-labelledby="about-contact" className="py-16 sm:py-20">
                         <Container className="max-w-3xl text-center">
                              <h2
                                   id="about-contact"
                                   className="text-3xl font-bold tracking-tight text-balance text-ink"
                              >
                                   {a.contactTitle}
                              </h2>
                              <p className="mt-4 text-lg text-ink-2">{a.contactBody}</p>
                              <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
                                   <CtaLink href={links.signup} variant="saffron" size="lg">
                                        {a.cta}
                                        <ChevronRight aria-hidden />
                                   </CtaLink>
                                   <CtaLink href={SUPPORT.telegram} variant="outline" size="lg">
                                        <MessageCircle aria-hidden />
                                        {SUPPORT.telegramHandle}
                                   </CtaLink>
                              </div>
                         </Container>
                    </section>
               </main>

               <SiteFooter m={landing.footer} home={home} locale={locale} />
               <CookieBanner initial={consent} />
          </TranslationsProvider>
     )
}
