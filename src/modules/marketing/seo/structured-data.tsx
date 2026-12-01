import { SUPPORT } from '@/shared/config/contact'

import { plans, startingPrice } from '../landing/data'
import { BRAND_ALTERNATE_NAMES, BRAND_NAME } from './brand'

/**
 * Structured data (JSON-LD) for the home page — what Google uses for the brand: the official
 * name + every spelling, the logo, the site name in results, and the product with its prices.
 */
export function landingStructuredData({ url, description }: { url: string; description: string }) {
     const organization = `${url}/#organization`
     const prices = plans.flatMap((p) => (p.monthly === null ? [] : [p.monthly]))
     return {
          '@context': 'https://schema.org',
          '@graph': [
               {
                    '@type': 'Organization',
                    '@id': organization,
                    name: BRAND_NAME,
                    alternateName: [...BRAND_ALTERNATE_NAMES],
                    url,
                    logo: `${url}/icon-512.png`,
                    sameAs: [SUPPORT.telegram],
                    areaServed: { '@type': 'Country', name: 'Cambodia' },
               },
               {
                    '@type': 'WebSite',
                    '@id': `${url}/#website`,
                    name: BRAND_NAME,
                    alternateName: [...BRAND_ALTERNATE_NAMES],
                    url,
                    inLanguage: ['en', 'km', 'zh'],
                    publisher: { '@id': organization },
               },
               {
                    '@type': 'SoftwareApplication',
                    name: BRAND_NAME,
                    applicationCategory: 'BusinessApplication',
                    applicationSubCategory: 'Restaurant QR ordering, POS and billing',
                    operatingSystem: 'Web',
                    url,
                    description,
                    publisher: { '@id': organization },
                    offers: {
                         '@type': 'AggregateOffer',
                         priceCurrency: 'USD',
                         lowPrice: startingPrice,
                         highPrice: Math.max(...prices),
                         offerCount: plans.length,
                    },
               },
          ],
     }
}

/** The FAQ as structured data (FAQPage): questions people search, with their answers */
export function faqStructuredData(items: { q: string; a: string }[]) {
     return {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: items.map((item) => ({
               '@type': 'Question',
               name: item.q,
               acceptedAnswer: { '@type': 'Answer', text: item.a },
          })),
     }
}

/** Renders structured data safely (no "</script>" can break out of the tag) */
export function StructuredData({ data }: { data: object }) {
     return (
          <script
               type="application/ld+json"
               dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
          />
     )
}
