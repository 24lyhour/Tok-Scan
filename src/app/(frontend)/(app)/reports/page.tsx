import { SalesSummaryPage, salesSummaryMetadata } from '@/modules/reports'

export const generateMetadata = () => salesSummaryMetadata('summary')

type SearchParams = Promise<Record<string, string | string[] | undefined>>

/** /reports — Sales Reports → Summary (Module 11): key figures + the report per business day and shift */
export default function Page({ searchParams }: { searchParams: SearchParams }) {
     return <SalesSummaryPage searchParams={searchParams} />
}
