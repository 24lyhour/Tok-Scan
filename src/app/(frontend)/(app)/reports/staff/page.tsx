import { SalesSummaryPage, salesSummaryMetadata } from '@/modules/reports'

export const generateMetadata = () => salesSummaryMetadata('staff')

type SearchParams = Promise<Record<string, string | string[] | undefined>>

/** /reports/staff — Sales Reports (Module 11): sales by staff (who served) */
export default function Page({ searchParams }: { searchParams: SearchParams }) {
     return <SalesSummaryPage searchParams={searchParams} section="staff" />
}
