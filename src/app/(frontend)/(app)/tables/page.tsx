import { TablesPage, tablesMetadata } from '@/modules/tables'
import { TablesSettingsPage } from '@/modules/tenancy'

export const generateMetadata = tablesMetadata

type SearchParams = Promise<Record<string, string | string[] | undefined>>

/** /tables — the floor plan, and under it how many tables the outlet has */
export default function Page({ searchParams }: { searchParams: SearchParams }) {
     return <TablesPage searchParams={searchParams} manage={<TablesSettingsPage />} />
}
