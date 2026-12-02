import { AnalyticsPage, analyticsMetadata } from '@/modules/reports'
import { DashboardTabs } from '@/modules/workspace'

export const generateMetadata = analyticsMetadata

type SearchParams = Promise<Record<string, string | string[] | undefined>>

/** /dashboard/analytics — Dashboard → Analytics: charts and trends (guide p.16) */
export default function Page({ searchParams }: { searchParams: SearchParams }) {
     return (
          <AnalyticsPage searchParams={searchParams} tabs={<DashboardTabs active="analytics" />} />
     )
}
