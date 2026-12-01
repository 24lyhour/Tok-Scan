import { LegalPage, legalMetadata } from '@/modules/marketing'

export const generateMetadata = () => legalMetadata('privacy')

export default function PrivacyPage() {
     return <LegalPage doc="privacy" />
}
