import { GuidePage, guideMetadata } from '@/modules/marketing'

/** The digital menu guide in Chinese (src/proxy.ts sets the language from the URL) */
export const generateMetadata = () => guideMetadata('digitalMenu')

export default function DigitalMenuPage() {
     return <GuidePage id="digitalMenu" />
}
