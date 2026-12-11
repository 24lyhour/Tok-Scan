/** English — the source of truth for stock groups (inventory module): km and zh must match it. */
import type { StockGroupErrorCode, UsualStockGroup } from '@/modules/inventory'
import type { PluralForms } from '@/shared/i18n/format'

export const inventoryStockGroups = {
     meta: { title: 'Stock groups' },
     intro: 'Your own groups for stock items — Meat & fish, Dry goods, Bar… One list for every branch.',
     columns: { name: 'Group', items: 'Items', order: 'Order', actions: 'Actions' },
     list: {
          add: 'Add group',
          empty: 'No groups yet. Add your own, or start with the usual ones.',
          edit: 'Rename',
          delete: 'Delete',
          /** `{name}` */
          deleteTitle: 'Delete “{name}”?',
          deleteBody: 'The group goes away. Archived items in it keep their history.',
          deleted: 'Group deleted',
          items: { one: '{count} item', other: '{count} items' } as PluralForms,
     },
     usual: {
          button: 'Add the usual groups',
          /** The starter groups' names (each language its own) */
          names: {
               meatFish: 'Meat & fish',
               vegetables: 'Vegetables & fruit',
               dryGoods: 'Dry goods',
               dairy: 'Dairy & eggs',
               drinks: 'Drinks',
               packaging: 'Packaging',
               other: 'Other',
          } satisfies Record<UsualStockGroup, string>,
     },
     form: {
          addTitle: 'Add group',
          editTitle: 'Rename group',
          nameEn: 'Name (English)',
          namePlaceholder: 'e.g. Sauces & spices',
          nameKm: 'Name (Khmer)',
          nameZh: 'Name (Chinese)',
          sortOrder: 'Order',
          sortOrderHint: 'Smaller numbers come first in the tabs and lists.',
          save: 'Save',
          saving: 'Saving…',
     },
     errors: {
          required: 'Please fill this in.',
          tooLong: 'This is too long.',
          numberInvalid: 'Please enter a number from 0 to 999.',
          tooMany: 'You have the most groups allowed (50).',
          inUse: 'Items are still in this group. Move them to another group first.',
          generic: 'Something went wrong. Please try again.',
     } satisfies Record<StockGroupErrorCode, string>,
}

export type InventoryStockGroupsContent = typeof inventoryStockGroups
