import { GuidePage, guideMetadata } from '@/modules/marketing'

/** The cashier & split bill guide in Chinese (src/proxy.ts sets the language from the URL) */
export const generateMetadata = () => guideMetadata('splitPayments')

export default function SplitPaymentsGuidePage() {
     return <GuidePage id="splitPayments" />
}
