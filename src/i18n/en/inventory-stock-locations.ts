/** English — the source of truth for stock locations (inventory module): km and zh must match it. */
import type {
     StockLocationErrorCode,
     StockLocationKind,
     StockLocationStatus,
} from '@/modules/inventory'

export const inventoryStockLocations = {
     meta: { title: 'Stock locations' },
     /** `{branch}` */
     intro: 'Where {branch} keeps stock: the store room, the kitchen, the bar. Stock is counted per location.',
     list: {
          add: 'Add location',
          empty: 'No stock locations at this branch yet.',
          edit: 'Edit',
          archive: 'Archive',
          /** `{name}` */
          archiveTitle: 'Archive “{name}”?',
          archiveBody: 'It leaves the list but keeps its history.',
          archived: 'Archived',
          salesDefault: 'Sold dishes take stock from here',
          status: { active: 'Active', archived: 'Archived' } satisfies Record<
               StockLocationStatus,
               string
          >,
     },
     columns: {
          name: 'Name',
          kind: 'Kind',
          sales: 'Sales',
          actions: 'Actions',
     },
     usual: {
          button: 'Add Store room and Kitchen',
          store: 'Store room',
          kitchen: 'Kitchen',
     },
     kinds: { store: 'Store room', kitchen: 'Kitchen', bar: 'Bar' } satisfies Record<
          StockLocationKind,
          string
     >,
     form: {
          addTitle: 'Add stock location',
          editTitle: 'Edit stock location',
          name: 'Name',
          namePlaceholder: 'e.g. Store room, Cold room, Bar',
          kind: 'Kind',
          salesDefault: 'Sold dishes take stock from here',
          salesDefaultHint:
               'When recipes are set, each dish sold takes its ingredients out of this location. One per branch.',
          save: 'Save',
          saving: 'Saving…',
     },
     errors: {
          required: 'Please fill this in.',
          tooLong: 'This is too long.',
          tooMany: 'This branch has the most locations allowed.',
          generic: 'Something went wrong. Please try again.',
     } satisfies Record<StockLocationErrorCode, string>,
}

export type InventoryStockLocationsContent = typeof inventoryStockLocations
