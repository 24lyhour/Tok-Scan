import { SalesSummaryPage, salesSummaryMetadata } from '@/modules/reports'

export const generateMetadata = () => salesSummaryMetadata('items')

type SearchParams = Promise<Record<string, string | string[] | undefined>>

/** /reports/items — Sales Reports (Module 11): item sales */
export default function Page({ searchParams }: { searchParams: SearchParams }) {
     return <SalesSummaryPage searchParams={searchParams} section="items" />
}
