import { SalesSummaryPage, salesSummaryMetadata } from '@/modules/reports'

export const generateMetadata = () => salesSummaryMetadata('drawers')

type SearchParams = Promise<Record<string, string | string[] | undefined>>

/** /reports/drawers — Sales Reports (Module 11): the cash drawers of the days, read only */
export default function Page({ searchParams }: { searchParams: SearchParams }) {
     return <SalesSummaryPage searchParams={searchParams} section="drawers" />
}
