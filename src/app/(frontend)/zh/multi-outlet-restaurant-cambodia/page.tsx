import { GuidePage, guideMetadata } from '@/modules/marketing'

/** The multi-outlet guide in Chinese (src/proxy.ts sets the language from the URL) */
export const generateMetadata = () => guideMetadata('multiOutlet')

export default function MultiOutletGuidePage() {
     return <GuidePage id="multiOutlet" />
}
