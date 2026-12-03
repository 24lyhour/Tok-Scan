import {
     BookOpenCheck,
     LayoutGrid,
     Package,
     ReceiptText,
     Users,
     Wallet,
     type LucideIcon,
} from 'lucide-react'

import { getTranslations } from '@/i18n/server'
import { PageTabs } from '@/shared/components/ui/page-tabs'
import { APP_ROUTES } from '@/shared/config/app-routes'

export const REPORT_SECTIONS = [
     'summary',
     'transactions',
     'staff',
     'items',
     'journal',
     'drawers',
] as const
export type ReportSection = (typeof REPORT_SECTIONS)[number]

export const SECTION_HREF: Record<ReportSection, string> = {
     summary: APP_ROUTES.reports,
     transactions: APP_ROUTES.reportsTransactions,
     staff: APP_ROUTES.reportsStaff,
     items: APP_ROUTES.reportsItems,
     journal: APP_ROUTES.reportsJournal,
     drawers: APP_ROUTES.reportsDrawers,
}
const ICON: Record<ReportSection, LucideIcon> = {
     summary: LayoutGrid,
     transactions: ReceiptText,
     staff: Users,
     items: Package,
     journal: BookOpenCheck,
     drawers: Wallet,
}

/**
 * Top of every Sales Reports page: Summary · Transactions · By staff · By item · Journal · Cash
 * drawers — the same
 * days and branch (`query` keeps them from tab to tab). Charts and trends live on the Dashboard
 * (Dashboard → Analytics).
 */
export async function ReportsTabs({
     active,
     query = '',
     counts = {},
}: {
     active: ReportSection
     /** The report's filters (from, to, scope) to keep from tab to tab */
     query?: string
     counts?: Partial<Record<ReportSection, string>>
}) {
     const { m } = await getTranslations('reports')
     return (
          <PageTabs
               label={m.tabs.label}
               active={active}
               tabs={REPORT_SECTIONS.map((id) => ({
                    id,
                    label: m.tabs[id],
                    icon: ICON[id],
                    count: counts[id],
                    href: query ? `${SECTION_HREF[id]}?${query}` : SECTION_HREF[id],
               }))}
          />
     )
}
