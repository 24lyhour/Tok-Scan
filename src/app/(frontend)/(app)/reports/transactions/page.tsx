import { SalesSummaryPage, salesSummaryMetadata } from '@/modules/reports'

export const generateMetadata = () => salesSummaryMetadata('transactions')

type SearchParams = Promise<Record<string, string | string[] | undefined>>

/** /reports/transactions — Sales Reports (Module 11): every order of the business days, filtered, with its totals */
export default function Page({ searchParams }: { searchParams: SearchParams }) {
     return <SalesSummaryPage searchParams={searchParams} section="transactions" />
}
