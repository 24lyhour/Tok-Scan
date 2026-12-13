/** English — the source of truth for the Stock tab (inventory module): km and zh must match it. */
import type { AdjustMode, StockAdjustErrorCode, StockMovementKind } from '@/modules/inventory'

export const inventoryStock = {
     meta: { title: 'Stock' },
     /** `{branch}` */
     intro: 'What {branch} has on hand, per location.',
     /** `{amount}` */
     value: 'Stock value {amount}',
     adjustButton: 'Adjust stock',
     notReady: 'Add your stock items and this branch’s locations first.',
     addItems: 'Add stock items',
     addLocations: 'Add locations',
     tabsLabel: 'Show',
     tabs: { all: 'All', low: 'Low', negative: 'Below zero' },
     searchPlaceholder: 'Search items',
     noMatch: 'No items match.',
     noItems: 'No stock items yet.',
     tableCaption: 'Stock on hand per location',
     /** All outlets view: every outlet's stock side by side */
     introAll: 'Stock at every outlet: each outlet’s locations added up.',
     tableCaptionAll: 'Stock on hand per outlet',
     /** `{amount}` */
     valueAll: 'All outlets {amount}',
     /** Totals row: `{count}` items shown; every cell in it is money */
     totalValue: 'Value · {count} items',
     outletScope: {
          label: 'Show',
          here: 'This outlet · {outlet}',
          all: 'All outlets',
          /** `{outlet}` — the item isn't kept there (Available in) and has no stock there */
          notKept: 'Not kept at {outlet}',
     },
     columns: { item: 'Item', total: 'Total', value: 'Value' },
     low: 'Low',
     ledger: {
          caption: 'Stock movements',
          at: 'When',
          kind: 'Kind',
          item: 'Item',
          location: 'Location',
          reason: 'Reason',
          quantity: 'Quantity',
          by: 'By',
          /** ± quantity × the unit cost it moved at */
          value: 'Value',
     },
     movements: {
          title: 'Latest movements',
          all: 'All movements',
          empty: 'No stock movements yet.',
     },
     kinds: {
          opening: 'Opening stock',
          adjust: 'Adjusted',
          waste: 'Waste',
          receive: 'Received',
          sale: 'Sold',
          sale_return: 'Sale returned',
          transfer_out: 'Sent',
          transfer_in: 'Received from transfer',
     } satisfies Record<StockMovementKind, string>,
     adjust: {
          title: 'Adjust stock',
          location: 'Location',
          item: 'Item',
          mode: 'What happened',
          modes: {
               add: 'Add stock',
               remove: 'Remove stock',
               waste: 'Waste / spoiled',
               count: 'Counted: set to',
          } satisfies Record<AdjustMode, string>,
          modeHints: {
               add: 'Stock you found or had before using tok-scan (the first time: opening stock).',
               remove: 'A correction: stock that is not there any more.',
               waste: 'Thrown away: expired, burnt, spilled.',
               count: 'What you counted; tok-scan records the difference.',
          } satisfies Record<AdjustMode, string>,
          /** `{unit}` */
          quantity: 'Quantity ({unit})',
          /** `{unit}` */
          counted: 'Counted ({unit})',
          reason: 'Reason',
          reasonPlaceholders: {
               add: 'e.g. Opening stock',
               remove: 'e.g. Wrong delivery count',
               waste: 'e.g. Expired',
               count: 'e.g. Weekly count',
          } satisfies Record<AdjustMode, string>,
          save: 'Save',
          saving: 'Saving…',
     },
     errors: {
          required: 'Please fill this in.',
          tooLong: 'This is too long.',
          numberInvalid: 'Please enter a quantity above zero.',
          notFound: 'This item or location is not available any more. Reload the page.',
          generic: 'Something went wrong. Please try again.',
     } satisfies Record<StockAdjustErrorCode, string>,
}

export type InventoryStockContent = typeof inventoryStock
