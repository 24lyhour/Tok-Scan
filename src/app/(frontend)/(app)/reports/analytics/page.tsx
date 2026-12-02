import { redirect } from 'next/navigation'

import { APP_ROUTES } from '@/shared/config/app-routes'

type SearchParams = Promise<Record<string, string | string[] | undefined>>

/** Old address: Analytics moved to the Dashboard (Dashboard → Analytics); keeps its query */
export default async function Page({ searchParams }: { searchParams: SearchParams }) {
     const query = new URLSearchParams()
     for (const [key, value] of Object.entries(await searchParams))
          for (const v of [value ?? []].flat()) query.append(key, v)
     const rest = query.toString()
     redirect(rest ? `${APP_ROUTES.dashboardAnalytics}?${rest}` : APP_ROUTES.dashboardAnalytics)
}
