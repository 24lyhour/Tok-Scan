/** English — the source of truth for stock items (inventory module): km and zh must match it. */
import type { StockItemErrorCode, StockItemStatus, StockUnit } from '@/modules/inventory'

export const inventoryStockItems = {
     meta: { title: 'Stock items' },
     intro: 'What you buy and keep: raw materials and ready goods. One list for every branch.',
     list: {
          tabsLabel: 'Group',
          all: 'All',
          noGroup: 'No group',
          searchPlaceholder: 'Search name or code',
          noMatch: 'No items match.',
          add: 'Add stock item',
          empty: 'No stock items yet. Add rice, meat, drinks… what you buy and keep.',
          edit: 'Edit',
          archive: 'Archive',
          /** `{name}` */
          archiveTitle: 'Archive “{name}”?',
          archiveBody:
               'It leaves the list but keeps its history. Stock already counted for it stays in the records.',
          archived: 'Archived',
          /** `{cost}` `{unit}` */
          costPerUnit: '{cost} / {unit}',
          noCost: 'No cost yet',
          status: { active: 'Active', archived: 'Archived' } satisfies Record<
               StockItemStatus,
               string
          >,
     },
     columns: {
          name: 'Name',
          group: 'Group',
          unit: 'Counted in',
          buy: 'Bought as',
          cost: 'Cost',
          low: 'Low at',
          actions: 'Actions',
     },
     units: { g: 'g', ml: 'ml', piece: 'piece' } satisfies Record<StockUnit, string>,
     form: {
          addTitle: 'Add stock item',
          editTitle: 'Edit stock item',
          nameEn: 'Name (English)',
          namePlaceholder: 'e.g. Jasmine rice',
          nameKm: 'Name (Khmer)',
          nameZh: 'Name (Chinese)',
          group: 'Group',
          noGroup: 'No group',
          groupHint: 'Groups are your own: add or rename them on the Groups tab.',
          sku: 'Code or barcode',
          baseUnit: 'Counted in',
          baseUnitHint: 'Stock is counted in this unit: grams, millilitres or pieces.',
          buyUnit: 'Bought as',
          buyUnitPlaceholder: 'e.g. sack 25 kg, case of 24',
          /** `{unit}` */
          buyFactor: 'How many {unit} in one',
          /** `{unit}` */
          costPer: 'Cost per {unit} (USD)',
          /** `{unit}` */
          minLevel: 'Low stock at ({unit})',
          costHint:
               'The cost is a starting point: goods received keep it up to date. Leave it empty to keep the current cost.',
          outlets: 'Available in',
          outletsHint: 'The outlets that keep and count this item.',
          save: 'Save',
          saving: 'Saving…',
     },
     outletScope: {
          label: 'Show',
          here: 'This outlet · {outlet}',
          all: 'All outlets',
          notAt: 'Not at {outlet}',
     },
     errors: {
          outletInvalid: 'Choose outlets of this restaurant.',
          required: 'Please fill this in.',
          tooLong: 'This is too long.',
          numberInvalid: 'Please enter a valid number.',
          generic: 'Something went wrong. Please try again.',
     } satisfies Record<StockItemErrorCode, string>,
}

export type InventoryStockItemsContent = typeof inventoryStockItems
