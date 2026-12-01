import { homeMetadata, LandingPage } from '@/modules/marketing'

export const generateMetadata = () => homeMetadata('/')

export default function HomePage() {
     return <LandingPage />
}
