import { homeMetadata, LandingPage } from '@/modules/marketing'

/** The home page in Khmer (src/proxy.ts sets the language from the URL) */
export const generateMetadata = () => homeMetadata('/km')

export default function HomePage() {
     return <LandingPage />
}
