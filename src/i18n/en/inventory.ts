/** English — the source of truth for inventories (inventory module): km and zh must match it. */
import type { InventoryErrorCode, InventoryStatus } from '@/modules/inventory'

export const inventory = {
     /** The tabs of every Inventory page (Module 17 spec §6) */
     tabs: {
          label: 'Inventory',
          stock: 'Stock',
          receipts: 'Receive',
          transfers: 'Transfers',
          stocktakes: 'Stocktakes',
          movements: 'Movements',
          items: 'Items',
          groups: 'Groups',
          products: 'Products',
          locations: 'Locations',
          recipes: 'Recipes',
     },
     /** A role that may not see stock (cashier, waiter) */
     denied: 'Your role can’t open Inventory. Ask the owner or a manager.',
     meta: { title: 'Inventories' },
     intro: 'Every inventory of your restaurant, in one place.',
     list: {
          add: 'Add inventory',
          empty: 'No inventories yet.',
          delete: 'Delete',
          /** `{name}` */
          deleteTitle: 'Delete “{name}”?',
          deleteBody: 'This can’t be undone.',
          status: { active: 'Active', archived: 'Archived' } satisfies Record<
               InventoryStatus,
               string
          >,
     },
     form: {
          addTitle: 'Add inventory',
          name: 'Name',
          save: 'Save',
          saving: 'Saving…',
     },
     errors: {
          required: 'Please fill this in.',
          tooLong: 'This is too long.',
          generic: 'Something went wrong. Please try again.',
     } satisfies Record<InventoryErrorCode, string>,
}

export type InventoryContent = typeof inventory
