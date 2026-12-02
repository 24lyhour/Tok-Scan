import { SalesSummaryPage, salesSummaryMetadata } from '@/modules/reports'

export const generateMetadata = salesSummaryMetadata

type SearchParams = Promise<Record<string, string | string[] | undefined>>

/** /reports — Sales Reports → Sales summary (Module 11): the closing report per business day and shift */
export default function Page({ searchParams }: { searchParams: SearchParams }) {
     return <SalesSummaryPage searchParams={searchParams} />
}
