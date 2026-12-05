import { GuidePage, guideMetadata } from '@/modules/marketing'

/** The cash drawer guide in Chinese (src/proxy.ts sets the language from the URL) */
export const generateMetadata = () => guideMetadata('cashDrawer')

export default function CashDrawerGuidePage() {
     return <GuidePage id="cashDrawer" />
}
