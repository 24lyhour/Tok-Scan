import {
     ArrowLeftRight,
     Boxes,
     UtensilsCrossed,
     ChefHat,
     History,
     Package,
     PackagePlus,
     Warehouse,
     type LucideIcon,
} from 'lucide-react'

import { getTranslations } from '@/i18n/server'
import { PageTabs } from '@/shared/components/ui/page-tabs'
import { APP_ROUTES } from '@/shared/config/app-routes'

/** The Inventory pages (Module 17 spec §6) — more tabs come with each phase (§8) */
export const INVENTORY_SECTIONS = [
     'stock',
     'receipts',
     'transfers',
     'movements',
     'items',
     'products',
     'recipes',
     'locations',
] as const
export type InventorySection = (typeof INVENTORY_SECTIONS)[number]

const HREF: Record<InventorySection, string> = {
     stock: APP_ROUTES.inventoryStock,
     receipts: APP_ROUTES.inventoryReceipts,
     transfers: APP_ROUTES.inventoryTransfers,
     movements: APP_ROUTES.inventoryMovements,
     items: APP_ROUTES.stockItems,
     products: APP_ROUTES.inventoryProducts,
     recipes: APP_ROUTES.inventoryRecipes,
     locations: APP_ROUTES.stockLocations,
}
const ICON: Record<InventorySection, LucideIcon> = {
     stock: Boxes,
     receipts: PackagePlus,
     transfers: ArrowLeftRight,
     movements: History,
     items: Package,
     products: UtensilsCrossed,
     recipes: ChefHat,
     locations: Warehouse,
}

/** Top of every Inventory page: Stock · Receive · Transfers · Movements · Items · Products · Recipes ·
 * Locations */
export async function InventoryTabs({ active }: { active: InventorySection }) {
     const { m } = await getTranslations('inventory')
     return (
          <PageTabs
               label={m.tabs.label}
               active={active}
               className="mb-4"
               tabs={INVENTORY_SECTIONS.map((id) => ({
                    id,
                    label: m.tabs[id],
                    href: HREF[id],
                    icon: ICON[id],
               }))}
          />
     )
}
