import { ChartColumn, LayoutDashboard } from 'lucide-react'

import { getTranslations } from '@/i18n/server'
import { getOrgContext } from '@/modules/tenancy'
import { PageTabs } from '@/shared/components/ui/page-tabs'
import { APP_ROUTES } from '@/shared/config/app-routes'

export type DashboardTab = 'overview' | 'analytics'

/**
 * Top of the Dashboard: Overview (today, live) · Analytics (charts and trends over a period).
 * Analytics is for owners / admins (it shows sales), so staff see no tabs at all.
 */
export async function DashboardTabs({ active }: { active: DashboardTab }) {
     const { can } = await getOrgContext()
     if (!can.viewReports) return null
     const { m } = await getTranslations('workspace')
     const t = m.dashboard.tabs
     return (
          <PageTabs
               label={t.label}
               active={active}
               tabs={[
                    {
                         id: 'overview',
                         label: t.overview,
                         icon: LayoutDashboard,
                         href: APP_ROUTES.dashboard,
                    },
                    {
                         id: 'analytics',
                         label: t.analytics,
                         icon: ChartColumn,
                         href: APP_ROUTES.dashboardAnalytics,
                    },
               ]}
          />
     )
}
