/** inventory data (Payload collections). */
import type { CollectionConfig } from 'payload'

import { Inventories } from './inventories/collection'
import { Recipes } from './recipes/collection'
import { StockGroups } from './stock-groups/collection'
import { StockItems } from './stock-items/collection'
import { StockLevels } from './stock-levels/collection'
import { StockLocations } from './stock-locations/collection'
import { StockMovements } from './stock-movements/collection'
import { StockReceipts } from './stock-receipts/collection'
import { StockTransfers } from './stock-transfers/collection'
import { Stocktakes } from './stocktakes/collection'

export const inventoryCollections: CollectionConfig[] = [
     Inventories,
     StockGroups,
     StockItems,
     StockLocations,
     Recipes,
     StockMovements,
     StockLevels,
     StockReceipts,
     StockTransfers,
     Stocktakes,
]

/**
 * The multi-tenant plugin adds `tenant` and scopes every read and write (Module 14 §5.2 rule 1).
 * Branch-level ones (stock-locations, -movements, -levels, -receipts, -transfers, stocktakes)
 * also carry `outlet`.
 */
export const inventoryTenantScoped = {
     inventories: {},
     'stock-groups': {},
     'stock-items': {},
     'stock-locations': {},
     recipes: {},
     'stock-movements': {},
     'stock-levels': {},
     'stock-receipts': {},
     'stock-transfers': {},
     stocktakes: {},
}

export {
     Inventories,
     Recipes,
     StockGroups,
     StockItems,
     StockLevels,
     StockLocations,
     StockMovements,
     StockReceipts,
     StockTransfers,
     Stocktakes,
}
