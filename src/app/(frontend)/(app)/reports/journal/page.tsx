import { SalesSummaryPage, salesSummaryMetadata } from '@/modules/reports'

export const generateMetadata = () => salesSummaryMetadata('journal')

type SearchParams = Promise<Record<string, string | string[] | undefined>>

/** /reports/journal — Sales Reports (Module 11): the journal for accounting */
export default function Page({ searchParams }: { searchParams: SearchParams }) {
     return <SalesSummaryPage searchParams={searchParams} section="journal" />
}
