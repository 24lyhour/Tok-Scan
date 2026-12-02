import { AnalyticsPage, analyticsMetadata } from '@/modules/reports'

export const generateMetadata = analyticsMetadata

type SearchParams = Promise<Record<string, string | string[] | undefined>>

/** /reports/analytics — Sales Reports → Analytics (guide p.16) */
export default function Page({ searchParams }: { searchParams: SearchParams }) {
     return <AnalyticsPage searchParams={searchParams} />
}
