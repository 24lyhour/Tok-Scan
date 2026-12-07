import { GuidePage, guideMetadata } from '@/modules/marketing'

/** The kitchen display guide in Chinese (src/proxy.ts sets the language from the URL) */
export const generateMetadata = () => guideMetadata('kitchenDisplay')

export default function KitchenDisplayPage() {
     return <GuidePage id="kitchenDisplay" />
}
