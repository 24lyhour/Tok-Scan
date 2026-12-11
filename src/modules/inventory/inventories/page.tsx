import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { getTranslations } from '@/i18n/server'
import { APP_ROUTES } from '@/shared/config/app-routes'

export async function inventoriesMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('inventory')
     return { title: m.meta.title }
}

/**
 * /inventory — the Inventory entry in the sidebar: opens its first tab, Stock (Module 17 spec §6).
 * The generator's placeholder list
 * (`inventories`) is no longer shown (spec §2: to be replaced).
 */
export async function InventoriesPage(): Promise<never> {
     redirect(APP_ROUTES.inventoryStock)
}
