import {
     ArrowLeftRight,
     Boxes,
     UtensilsCrossed,
     ChefHat,
     ClipboardCheck,
     History,
     Package,
     Tags,
     PackagePlus,
     Warehouse,
     type LucideIcon,
} from 'lucide-react'

import { getTranslations } from '@/i18n/server'
import { PageTabs } from '@/shared/components/ui/page-tabs'
import { APP_ROUTES } from '@/shared/config/app-routes'

/**
 * The Inventory pages (Module 17 spec §6) — more tabs come with each phase (§8). Products first
 * (decided 2026-12-13): "how many portions can we still sell" is what staff check every day.
 */
export const INVENTORY_SECTIONS = [
     'products',
     'stock',
     'receipts',
     'transfers',
     'stocktakes',
     'movements',
     'items',
     'groups',
     'recipes',
     'locations',
] as const
export type InventorySection = (typeof INVENTORY_SECTIONS)[number]

const HREF: Record<InventorySection, string> = {
     stock: APP_ROUTES.inventoryStock,
     receipts: APP_ROUTES.inventoryReceipts,
     transfers: APP_ROUTES.inventoryTransfers,
     stocktakes: APP_ROUTES.inventoryStocktakes,
     movements: APP_ROUTES.inventoryMovements,
     items: APP_ROUTES.stockItems,
     groups: APP_ROUTES.stockGroups,
     products: APP_ROUTES.inventoryProducts,
     recipes: APP_ROUTES.inventoryRecipes,
     locations: APP_ROUTES.stockLocations,
}
const ICON: Record<InventorySection, LucideIcon> = {
     stock: Boxes,
     receipts: PackagePlus,
     transfers: ArrowLeftRight,
     stocktakes: ClipboardCheck,
     movements: History,
     items: Package,
     groups: Tags,
     products: UtensilsCrossed,
     recipes: ChefHat,
     locations: Warehouse,
}

/** Top of every Inventory page: Products · Stock · Receive · Transfers · Stocktakes · Movements ·
 * Items · Groups · Recipes · Locations */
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
