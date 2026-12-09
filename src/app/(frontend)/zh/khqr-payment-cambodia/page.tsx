import { GuidePage, guideMetadata } from '@/modules/marketing'

/** The KHQR payments guide in Chinese (src/proxy.ts sets the language from the URL) */
export const generateMetadata = () => guideMetadata('khqrPayments')

export default function KhqrPaymentsGuidePage() {
     return <GuidePage id="khqrPayments" />
}
