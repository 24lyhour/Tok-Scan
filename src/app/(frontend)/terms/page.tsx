import { LegalPage, legalMetadata } from '@/modules/marketing'

export const generateMetadata = () => legalMetadata('terms')

export default function TermsPage() {
     return <LegalPage doc="terms" />
}
