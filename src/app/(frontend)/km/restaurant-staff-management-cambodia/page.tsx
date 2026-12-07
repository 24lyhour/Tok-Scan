import { GuidePage, guideMetadata } from '@/modules/marketing'

/** The staff & shifts guide in Khmer (src/proxy.ts sets the language from the URL) */
export const generateMetadata = () => guideMetadata('staffShifts')

export default function StaffShiftsPage() {
     return <GuidePage id="staffShifts" />
}
