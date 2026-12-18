/** English — the source of truth for stocktakes (inventory module): km and zh must match it. */
import type { StocktakeErrorCode, StocktakeStatus } from '@/modules/inventory'

export const inventoryStocktakes = {
     meta: { title: 'Stocktakes' },
     intro: 'Count what is really on the shelves of a location. Save your counts as you go; Complete sets the stock to what you counted.',
     newButton: 'New count',
     notReady: 'Add your stock items and a location first.',
     addItems: 'Add stock items',
     addLocations: 'Add locations',
     tabsLabel: 'Show',
     tabs: { all: 'All', counting: 'Counting', completed: 'Completed', cancelled: 'Cancelled' },
     searchPlaceholder: 'Search by number, location or note',
     noMatch: 'No counts match.',
     empty: 'No counts yet. Tap New count to count a location.',
     columns: {
          number: 'Number',
          location: 'Location',
          started: 'Started',
          progress: 'Counted',
          value: 'Difference',
          status: 'Status',
          by: 'By',
          actions: 'Actions',
     },
     status: {
          counting: 'Counting',
          completed: 'Completed',
          cancelled: 'Cancelled',
     } satisfies Record<StocktakeStatus, string>,
     /** `{counted}`, `{total}` */
     progress: '{counted} of {total} items',
     /** `{count}` */
     changed: '{count} changed',
     allMatched: 'All matched',
     /** `{count}` */
     total: '{count} counts',
     countButton: 'Count',
     completeButton: 'Complete',
     viewButton: 'View',
     cancelButton: 'Cancel count',
     /** `{number}` */
     cancelTitle: 'Cancel {number}?',
     cancelBody: 'The counts are dropped and the stock doesn’t change.',
     cancelled: 'Count cancelled',
     start: {
          title: 'New count',
          location: 'Location',
          /** `{name}` */
          counting: '{name} (already counting)',
          hint: 'Every item this location keeps is listed with what tok-scan has now. You count what is really there.',
          note: 'Note',
          notePlaceholder: 'e.g. End of month',
          save: 'Start counting',
          saving: 'Starting…',
          done: 'Count started: tap Count to enter what you find',
     },
     count: {
          /** `{number}` */
          title: 'Count {number}',
          /** `{location}` */
          intro: '{location}: enter what you find. Leave a line empty if you didn’t count it: its stock won’t change.',
          search: 'Search items',
          onlyLeft: 'Only not counted',
          /** `{counted}`, `{total}` */
          progress: '{counted} of {total} counted',
          /** `{quantity}` */
          expected: 'Expected {quantity}',
          matches: 'Matches',
          same: 'Same',
          /** `{item}` */
          sameN: '{item}: same as expected',
          /** `{item}`, `{unit}` */
          countedN: 'Counted {item} ({unit})',
          noGroup: 'No group',
          noMatch: 'No items match.',
          save: 'Save counts',
          saving: 'Saving…',
          saved: 'Counts saved',
     },
     complete: {
          /** `{number}` */
          title: 'Complete {number}?',
          /** `{counted}`, `{total}` */
          intro: '{counted} of {total} items counted. Each counted item is set to what you counted; items not counted don’t change.',
          /** `{count}` */
          moved: 'The stock of {count} items changed while you were counting (sales or moves): the difference is taken from the stock now.',
          columns: {
               item: 'Item',
               expected: 'Now',
               counted: 'Counted',
               difference: 'Difference',
               value: 'Value',
          },
          none: 'Everything you counted matches the stock.',
          total: 'Total difference',
          notCounted: 'Nothing is counted yet. Tap Count, enter what you find and save.',
          save: 'Complete',
          saving: 'Completing…',
          done: 'Count completed: stock updated',
     },
     details: {
          /** `{location}`, `{at}`, `{by}` */
          intro: '{location} · {at} · {by}',
          /** `{counted}`, `{total}` */
          counted: '{counted} of {total} items counted.',
     },
     errors: {
          required: 'Please fill this in.',
          tooLong: 'This is too long.',
          numberInvalid: 'Enter a number, 0 or more.',
          alreadyOpen: 'This location is already being counted. Finish or cancel that count first.',
          noItems: 'This location has no stock items yet. Add items available at this branch first.',
          nothingCounted: 'Nothing is counted yet. Tap Count, enter what you find and save.',
          notFound: 'This count or location is no longer available.',
          generic: 'Something went wrong. Please try again.',
     } satisfies Record<StocktakeErrorCode, string>,
}

export type InventoryStocktakesContent = typeof inventoryStocktakes
