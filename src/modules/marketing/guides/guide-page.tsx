import { Check, ChevronRight, X } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { getServerURL } from '@/shared/config/server-url'
import { formatMoney, interpolate, localizeDigits } from '@/shared/i18n/format'
import { LOCALE_HOME_PATH, type Locale } from '@/shared/i18n/locales'

import { CookieBanner, getConsent } from '../consent'
import { links, sectionHref, startingPrice } from '../landing/data'
import { Container, CtaLink, Eyebrow } from '../landing/components/primitives'
import { SiteFooter } from '../landing/components/sections'
import { SiteHeader } from '../landing/components/site-header'
import { siteUrl } from '../seo/brand'
import { breadcrumbStructuredData, faqStructuredData, StructuredData } from '../seo/structured-data'
import { shareMetadata } from '../share/metadata'
import { SHARE_IMAGE_ALT, SHARE_IMAGE_SIZE } from '../share/share-image'

/** The share picture's fixed address (src/app/(frontend)/share-image) */
const SHARE_IMAGE_PATH = '/share-image'
import { type GuideId, guideLanguages, guidePath } from './data'
import { GuideScreenshot } from './screenshot'

/** Open Graph locale codes */
const OG_LOCALE: Record<Locale, string> = { en: 'en_US', km: 'km_KH', zh: 'zh_CN' }

/** Text with `{price}` = the cheapest plan per month (data, not copy) */
const withPrice = (text: string) => interpolate(text, { price: formatMoney(startingPrice) })

/**
 * Metadata of a guide in the page's language (its URL says which: /…, /km/…, /zh/…): title,
 * description, canonical URL, hreflang links to the other languages, and the share card.
 */
export async function guideMetadata(id: GuideId): Promise<Metadata> {
     const { m, locale } = await getTranslations('guides')
     const { title, description } = m[id].meta
     const path = guidePath(id, locale)
     const share = shareMetadata({ title, description, path })
     return {
          title: { absolute: title },
          description,
          alternates: { canonical: path, languages: guideLanguages(id) },
          ...share,
          // Their own Open Graph tags replace the home page's picture: point at the same one
          openGraph: {
               ...share.openGraph,
               type: 'article',
               locale: OG_LOCALE[locale],
               images: [{ url: SHARE_IMAGE_PATH, ...SHARE_IMAGE_SIZE, alt: SHARE_IMAGE_ALT }],
          },
          twitter: { ...share.twitter, images: [SHARE_IMAGE_PATH] },
     }
}

/**
 * A guide page (/digital-menu-cambodia …): one topic people search for, explained for restaurant
 * owners — what it is, compared with the old way, features, steps, price, FAQ — leading to sign-up.
 * Same header and footer as the home page; FAQ and breadcrumb as structured data for Google.
 */
export async function GuidePage({ id }: { id: GuideId }) {
     const { m, locale } = await getTranslations('guides')
     const landing = (await getTranslations('landing', locale)).m
     const common = (await getTranslations('common', locale)).m
     const consent = await getConsent()
     const g = m[id]
     const home = LOCALE_HOME_PATH[locale]
     const url = siteUrl(getServerURL())
     const absolute = (path: string) => `${url}${path === '/' ? '' : path}`
     const faq = g.faq.items.map((item) => ({ q: item.q, a: withPrice(item.a) }))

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
                    data={breadcrumbStructuredData([
                         { name: m.home, url: absolute(home) },
                         { name: g.breadcrumb, url: absolute(guidePath(id, locale)) },
                    ])}
               />
               <StructuredData data={faqStructuredData(faq)} />

               <main id="main">
                    {/* Hero */}
                    <section
                         aria-labelledby="guide-title"
                         className="relative isolate overflow-hidden bg-brand-900 text-white"
                    >
                         {/* soft green glow behind the picture, as on the home page */}
                         <div
                              aria-hidden
                              className="absolute inset-0 -z-10 bg-[radial-gradient(60%_70%_at_80%_40%,var(--color-glow-brand),transparent_70%)]"
                         />
                         <Container className="grid items-center gap-12 py-14 sm:py-20 lg:grid-cols-[1.1fr_1fr] lg:gap-10">
                              <div>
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
                                                  {g.breadcrumb}
                                             </li>
                                        </ol>
                                   </nav>
                                   <p className="mt-6 text-xs font-semibold tracking-[0.18em] text-saffron-300 uppercase">
                                        {g.eyebrow}
                                   </p>
                                   <h1
                                        id="guide-title"
                                        className="mt-3 max-w-3xl text-4xl font-bold tracking-[-0.03em] text-balance sm:text-5xl"
                                   >
                                        {g.title}
                                   </h1>
                                   <p className="mt-5 max-w-2xl text-lg text-pretty text-white/75">
                                        {g.intro}
                                   </p>
                                   <p className="mt-3 text-sm text-white/55">{m.forWho}</p>
                                   <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                                        <CtaLink href={links.signup} variant="saffron" size="lg">
                                             {g.primaryCta}
                                             <ChevronRight aria-hidden />
                                        </CtaLink>
                                        <CtaLink
                                             href={sectionHref('#pricing', home)}
                                             variant="outlineLight"
                                             size="lg"
                                        >
                                             {g.secondaryCta}
                                        </CtaLink>
                                   </div>
                              </div>
                              {/* What it really looks like: a screenshot of tok-scan, in the page's language */}
                              <GuideScreenshot id={id} locale={locale} alt={m.visuals[id]} />
                         </Container>
                    </section>

                    {/* What it is */}
                    <section aria-labelledby="guide-what" className="py-16 sm:py-20">
                         <Container className="max-w-3xl">
                              <h2
                                   id="guide-what"
                                   className="text-3xl font-bold tracking-tight text-ink"
                              >
                                   {g.what.title}
                              </h2>
                              {g.what.body.map((p) => (
                                   <p key={p} className="mt-4 text-lg leading-relaxed text-ink-2">
                                        {p}
                                   </p>
                              ))}
                         </Container>
                    </section>

                    {/* Compared with the old way */}
                    <section aria-labelledby="guide-compare" className="bg-paper py-16 sm:py-20">
                         <Container className="max-w-4xl">
                              <h2
                                   id="guide-compare"
                                   className="text-3xl font-bold tracking-tight text-ink"
                              >
                                   {g.compare.title}
                              </h2>
                              <div className="mt-8 overflow-x-auto rounded-2xl border border-line bg-white">
                                   <table className="w-full min-w-[34rem] text-left text-sm">
                                        <thead className="border-b border-line bg-paper text-ink">
                                             <tr>
                                                  <th
                                                       scope="col"
                                                       className="px-4 py-3 font-semibold"
                                                  >
                                                       <span className="sr-only">
                                                            {g.breadcrumb}
                                                       </span>
                                                       {g.compare.topic}
                                                  </th>
                                                  <th
                                                       scope="col"
                                                       className="px-4 py-3 font-semibold text-brand-700"
                                                  >
                                                       {g.compare.ours}
                                                  </th>
                                                  <th
                                                       scope="col"
                                                       className="px-4 py-3 font-semibold text-ink-3"
                                                  >
                                                       {g.compare.theirs}
                                                  </th>
                                             </tr>
                                        </thead>
                                        <tbody className="divide-y divide-line">
                                             {g.compare.rows.map((row) => (
                                                  <tr key={row.topic}>
                                                       <th
                                                            scope="row"
                                                            className="px-4 py-3 font-medium text-ink"
                                                       >
                                                            {row.topic}
                                                       </th>
                                                       <td className="px-4 py-3 text-ink">
                                                            <span className="inline-flex items-start gap-2">
                                                                 <Check
                                                                      aria-hidden
                                                                      className="mt-0.5 size-4 shrink-0 text-success"
                                                                 />
                                                                 {row.ours}
                                                            </span>
                                                       </td>
                                                       <td className="px-4 py-3 text-ink-3">
                                                            <span className="inline-flex items-start gap-2">
                                                                 <X
                                                                      aria-hidden
                                                                      className="mt-0.5 size-4 shrink-0"
                                                                 />
                                                                 {row.theirs}
                                                            </span>
                                                       </td>
                                                  </tr>
                                             ))}
                                        </tbody>
                                   </table>
                              </div>
                         </Container>
                    </section>

                    {/* Features */}
                    <section aria-labelledby="guide-features" className="py-16 sm:py-20">
                         <Container>
                              <h2
                                   id="guide-features"
                                   className="text-3xl font-bold tracking-tight text-ink"
                              >
                                   {g.features.title}
                              </h2>
                              <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                   {g.features.items.map((f) => (
                                        <li
                                             key={f.title}
                                             className="rounded-2xl border border-line bg-white p-5"
                                        >
                                             <h3 className="font-semibold text-ink">{f.title}</h3>
                                             <p className="mt-2 text-sm leading-relaxed text-ink-2">
                                                  {f.body}
                                             </p>
                                        </li>
                                   ))}
                              </ul>
                         </Container>
                    </section>

                    {/* Steps */}
                    <section aria-labelledby="guide-steps" className="bg-paper py-16 sm:py-20">
                         <Container>
                              <h2
                                   id="guide-steps"
                                   className="text-3xl font-bold tracking-tight text-ink"
                              >
                                   {g.steps.title}
                              </h2>
                              <ol className="mt-8 grid gap-4 md:grid-cols-3">
                                   {g.steps.items.map((step, i) => (
                                        <li
                                             key={step.title}
                                             className="rounded-2xl border border-line bg-white p-5"
                                        >
                                             <span className="flex size-9 items-center justify-center rounded-full bg-brand-700 text-sm font-bold text-white">
                                                  {localizeDigits(i + 1, locale)}
                                             </span>
                                             <h3 className="mt-4 font-semibold text-ink">
                                                  {step.title}
                                             </h3>
                                             <p className="mt-2 text-sm leading-relaxed text-ink-2">
                                                  {step.body}
                                             </p>
                                        </li>
                                   ))}
                              </ol>
                         </Container>
                    </section>

                    {/* Price */}
                    <section aria-labelledby="guide-price" className="py-16 sm:py-20">
                         <Container className="max-w-3xl">
                              <h2
                                   id="guide-price"
                                   className="text-3xl font-bold tracking-tight text-ink"
                              >
                                   {g.price.title}
                              </h2>
                              <p className="mt-4 text-lg leading-relaxed text-ink-2">
                                   {withPrice(g.price.body)}
                              </p>
                         </Container>
                    </section>

                    {/* FAQ */}
                    <section aria-labelledby="guide-faq" className="bg-paper py-16 sm:py-20">
                         <Container className="max-w-3xl">
                              <h2
                                   id="guide-faq"
                                   className="text-3xl font-bold tracking-tight text-ink"
                              >
                                   {g.faq.title}
                              </h2>
                              <div className="mt-6 divide-y divide-line rounded-2xl border border-line bg-white px-5">
                                   {faq.map((item) => (
                                        <details key={item.q} className="group">
                                             <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-left font-semibold text-ink [&::-webkit-details-marker]:hidden">
                                                  <h3>{item.q}</h3>
                                                  <ChevronRight
                                                       aria-hidden
                                                       className="size-4 shrink-0 text-ink-3 transition-transform group-open:rotate-90"
                                                  />
                                             </summary>
                                             <p className="pb-5 leading-relaxed text-ink-2">
                                                  {item.a}
                                             </p>
                                        </details>
                                   ))}
                              </div>
                         </Container>
                    </section>

                    {/* Final call */}
                    <section aria-labelledby="guide-final" className="py-16 sm:py-20">
                         <Container className="max-w-3xl text-center">
                              <Eyebrow>{g.eyebrow}</Eyebrow>
                              <h2
                                   id="guide-final"
                                   className="mt-3 text-3xl font-bold tracking-tight text-balance text-ink"
                              >
                                   {g.final.title}
                              </h2>
                              <p className="mt-4 text-lg text-ink-2">{g.final.body}</p>
                              <CtaLink
                                   href={links.signup}
                                   variant="saffron"
                                   size="lg"
                                   className="mt-8"
                              >
                                   {g.final.cta}
                                   <ChevronRight aria-hidden />
                              </CtaLink>
                         </Container>
                    </section>
               </main>

               <SiteFooter m={landing.footer} home={home} locale={locale} />
               <CookieBanner initial={consent} />
          </TranslationsProvider>
     )
}
