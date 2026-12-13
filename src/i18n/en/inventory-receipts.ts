/** English — the source of truth for goods received (inventory module): km and zh must match it. */
import type { ReceiptErrorCode } from '@/modules/inventory'

export const inventoryReceipts = {
     meta: { title: 'Receive goods' },
     intro: 'Deliveries received at this branch. Each one adds stock and updates the item’s average cost.',
     receiveButton: 'Receive goods',
     notReady: 'Add stock items and this branch’s locations first.',
     addItems: 'Add stock items',
     addLocations: 'Add locations',
     empty: 'No goods received yet.',
     searchPlaceholder: 'Search number, supplier or invoice',
     noMatch: 'No deliveries match.',
     /** `{count}` deliveries shown */
     totalReceipts: 'Total · {count} deliveries',
     columns: {
          number: 'Number',
          at: 'Received',
          location: 'Into',
          supplier: 'Supplier',
          lines: 'What came',
          total: 'Total',
          by: 'By',
     },
     form: {
          title: 'Receive goods',
          location: 'Into',
          supplier: 'Supplier',
          supplierPlaceholder: 'e.g. Lucky Market',
          invoiceRef: 'Supplier’s invoice no.',
          lines: 'What came',
          /** `{n}` */
          itemN: 'Item {n}',
          /** `{n}` */
          removeN: 'Remove line {n}',
          pickItem: 'Choose a stock item…',
          /** `{unit}` */
          quantity: 'How many ({unit})',
          /** `{unit}` */
          cost: 'Cost per {unit} (USD)',
          /** `{amount}` `{base}` `{unit}` */
          lineTotal: '{amount} · adds {base} {unit}',
          addLine: 'Add line',
          total: 'Total',
          costHint: 'The cost is filled with the item’s current cost; change it to what you paid.',
          save: 'Receive',
          saving: 'Saving…',
     },
     errors: {
          required: 'Choose a stock item for each line.',
          tooLong: 'This is too long.',
          numberInvalid: 'Each line needs a quantity above zero and a valid cost.',
          linesRequired: 'Add at least one item.',
          duplicate: 'Each item only once per delivery.',
          tooMany: 'Too many lines for one delivery.',
          notFound: 'An item or the location is not available any more. Reload the page.',
          generic: 'Something went wrong. Please try again.',
     } satisfies Record<ReceiptErrorCode, string>,
}

export type InventoryReceiptsContent = typeof inventoryReceipts
