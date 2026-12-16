import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { AssistantWidget } from '@/modules/agents'
import { getServerURL } from '@/shared/config/server-url'

import { CookieBanner, getConsent } from '../consent'
import { faqAnswer, featureGuides, featureIds, links, startingPrice, storeLinks } from './data'

import { Alerts } from './components/alerts'
import { BeforeAfter } from './components/before-after'
import { Benefits } from './components/benefits'
import { Devices } from './components/devices'
import { Hero } from './components/hero'
import { Pricing } from './components/pricing'
import { Showcase } from './components/showcase'
import { Trust } from './components/trust'
import {
     Chains,
     Faq,
     Features,
     FinalCta,
     HowItWorks,
     MadeFor,
     QrMenuSection,
     SiteFooter,
} from './components/sections'
import { SiteHeader } from './components/site-header'
import { guidePath } from '../guides/data'
import { siteUrl } from '../seo/brand'
import { faqStructuredData, landingStructuredData, StructuredData } from '../seo/structured-data'

/** tok-scan public landing page — guide p.21 (desktop) & p.22 (mobile). Sells to restaurant, café and coffee-shop owners. */
export async function LandingPage() {
     const { m, locale } = await getTranslations('landing')
     const common = (await getTranslations('common', locale)).m
     const consent = await getConsent()

     return (
          // Client components below read these namespaces (header, pricing, chat, cookie banner)
          <TranslationsProvider namespaces={['landing', 'assistant', 'consent']}>
               <a
                    href="#main"
                    className="sr-only z-50 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-ink focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
               >
                    {common.skipToContent}
               </a>
               <SiteHeader />
               <StructuredData
                    data={landingStructuredData({
                         url: siteUrl(getServerURL()),
                         description: m.meta.description,
                         features: featureIds.map((id) => m.features.items[id].title),
                    })}
               />
               <StructuredData
                    data={faqStructuredData(
                         m.faq.items.map((item) => ({ q: item.q, a: faqAnswer(item.a) })),
                    )}
               />
               <main id="main">
                    <Hero m={m.hero} />
                    <Benefits m={m.benefits} />
                    <MadeFor m={m.businesses} />
                    <BeforeAfter m={m.beforeAfter} />
                    <HowItWorks m={m.how} locale={locale} />
                    <Showcase m={m.showcase} locale={locale} />
                    <Features
                         m={m.features}
                         guideHref={(id) => {
                              const guide = featureGuides[id]
                              return guide ? guidePath(guide, locale) : null
                         }}
                    />
                    <Alerts m={m.alerts} />
                    <Chains m={m.chains} />
                    <Pricing />
                    <Trust m={m.trust} />
                    <Devices m={m.devices} stores={storeLinks()} />
                    <QrMenuSection m={m.qrMenu} guideHref={guidePath('digitalMenu', locale)} />
                    <Faq m={m.faq} />
                    <FinalCta m={m.finalCta} />
               </main>
               <SiteFooter m={m.footer} locale={locale} />
               <CookieBanner initial={consent} />
               <AssistantWidget
                    audience="visitor"
                    links={{ signup: links.signup, pricing: '#pricing', contact: links.telegram }}
                    startingPrice={startingPrice}
               />
          </TranslationsProvider>
     )
}
