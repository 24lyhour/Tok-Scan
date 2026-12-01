import type { Metadata } from 'next'

import { getTranslations } from '@/i18n/server'
import { LandingPage, shareMetadata } from '@/modules/marketing'

export async function generateMetadata(): Promise<Metadata> {
     const { t } = await getTranslations('landing')
     const title = t('meta.title')
     const description = t('meta.description')
     return {
          title: { absolute: title },
          description,
          // One official address for the home page (no duplicates with ?query variants)
          alternates: { canonical: '/' },
          ...shareMetadata({ title, description }),
     }
}

export default function HomePage() {
     return <LandingPage />
}
