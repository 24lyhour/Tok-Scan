/** English — the source of truth for the stock ledger tab (inventory module): km and zh must match it. */
export const inventoryMovements = {
     meta: { title: 'Stock movements' },
     tabsLabel: 'Kind',
     all: 'All',
     searchPlaceholder: 'Search reason, receipt or order no.',
     location: 'Location',
     item: 'Item',
     allLocations: 'All locations',
     allItems: 'All items',
     /** `{count}` lines matching the tab, search and filters (every page) */
     totalLines: 'Total · {count} lines',
}

export type InventoryMovementsContent = typeof inventoryMovements
