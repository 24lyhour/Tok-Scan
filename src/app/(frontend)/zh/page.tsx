import { homeMetadata, LandingPage } from '@/modules/marketing'

/** The home page in Chinese (src/proxy.ts sets the language from the URL) */
export const generateMetadata = () => homeMetadata('/zh')

export default function HomePage() {
     return <LandingPage />
}
