import { AboutPage, aboutMetadata } from '@/modules/marketing'

/** About tok-scan in Khmer (src/proxy.ts sets the language from the URL) */
export const generateMetadata = () => aboutMetadata()

export default function About() {
     return <AboutPage />
}
