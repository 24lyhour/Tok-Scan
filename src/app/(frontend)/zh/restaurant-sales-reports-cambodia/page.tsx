import { GuidePage, guideMetadata } from '@/modules/marketing'

/** The sales reports guide in Chinese (src/proxy.ts sets the language from the URL) */
export const generateMetadata = () => guideMetadata('salesReports')

export default function SalesReportsGuidePage() {
     return <GuidePage id="salesReports" />
}
