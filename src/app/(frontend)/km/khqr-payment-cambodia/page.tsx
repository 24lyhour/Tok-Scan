import { GuidePage, guideMetadata } from '@/modules/marketing'

/** The KHQR payments guide in Khmer (src/proxy.ts sets the language from the URL) */
export const generateMetadata = () => guideMetadata('khqrPayments')

export default function KhqrPaymentsGuidePage() {
     return <GuidePage id="khqrPayments" />
}
