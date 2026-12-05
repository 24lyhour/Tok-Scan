import { GuidePage, guideMetadata } from '@/modules/marketing'

/** The restaurant POS guide in Khmer (src/proxy.ts sets the language from the URL) */
export const generateMetadata = () => guideMetadata('restaurantPos')

export default function RestaurantPosPage() {
     return <GuidePage id="restaurantPos" />
}
