/**
 * Backend entry of the inventory module: its collections (src/modules/index.ts) and the orders
 * collection's stock hook (ordering — sold dishes take their recipes out of stock).
 */
export { inventoryCollections, inventoryTenantScoped } from './collections'
export { orderStockHook } from './hooks/order-stock'
