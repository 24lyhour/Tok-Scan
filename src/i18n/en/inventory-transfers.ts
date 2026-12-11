/** English — the source of truth for stock transfers (inventory module): km and zh must match it. */
import type { StockTransferStatus, TransferErrorCode } from '@/modules/inventory'

export const inventoryTransfers = {
     meta: { title: 'Transfers' },
     intro: 'Move stock between this branch’s locations, or send it to another branch — they receive it on their Transfers tab.',
     newButton: 'New transfer',
     notReady: 'Add your stock items and at least two locations first.',
     addItems: 'Add stock items',
     addLocations: 'Add locations',
     tabsLabel: 'Show',
     tabs: { all: 'All', incoming: 'Incoming', outgoing: 'On the way', done: 'Done' },
     searchPlaceholder: 'Search by number or note',
     noMatch: 'No transfers match.',
     empty: 'No transfers yet.',
     columns: {
          number: 'Number',
          at: 'Sent',
          route: 'From → To',
          lines: 'Items',
          status: 'Status',
          by: 'By',
          actions: 'Actions',
     },
     status: {
          sent: 'On the way',
          received: 'Received',
          cancelled: 'Cancelled',
          waiting: 'Waiting for you',
     } satisfies Record<StockTransferStatus | 'waiting', string>,
     /** `{quantity}` */
     arrived: '{quantity} arrived',
     receiveButton: 'Receive',
     cancelButton: 'Cancel transfer',
     /** `{number}` */
     cancelTitle: 'Cancel {number}?',
     /** `{location}` */
     cancelBody: 'What was sent goes back into {location}.',
     cancelled: 'Transfer cancelled',
     form: {
          title: 'New transfer',
          from: 'From',
          to: 'To',
          thisBranch: 'This branch',
          hereHint: 'Inside this branch the stock moves at once.',
          /** `{branch}` */
          awayHint: '{branch} receives it on its Transfers tab; until then it shows as On the way.',
          lines: 'Items',
          /** `{n}` */
          itemN: 'Item {n}',
          /** `{n}` */
          quantityN: 'Quantity of item {n}',
          /** `{n}` */
          removeN: 'Remove item {n}',
          pickItem: 'Choose an item',
          /** `{unit}` */
          quantity: 'Quantity ({unit})',
          /** `{quantity}`, `{location}` */
          available: '{quantity} in {location}',
          addLine: 'Add item',
          note: 'Note',
          save: 'Send',
          saving: 'Sending…',
          moved: 'Stock moved',
          sent: 'Transfer sent',
     },
     receive: {
          /** `{number}` */
          title: 'Receive {number}',
          /** `{from}`, `{to}` */
          intro: 'From {from} into {to}. Enter what arrived — less than was sent stays visible on the transfer.',
          /** `{item}`, `{unit}` */
          arrivedN: 'Arrived ({unit})',
          /** `{quantity}` */
          sent: 'Sent {quantity}',
          save: 'Receive',
          saving: 'Receiving…',
          done: 'Transfer received',
     },
     errors: {
          required: 'Please fill this in.',
          tooLong: 'This is too long.',
          numberInvalid: 'Enter a quantity above 0.',
          linesRequired: 'Add at least one item.',
          duplicate: 'Each item only once.',
          tooMany: 'Too many items for one transfer.',
          sameLocation: 'Choose a different location to send to.',
          notFound: 'This transfer, location or item is no longer available.',
          generic: 'Something went wrong. Please try again.',
     } satisfies Record<TransferErrorCode, string>,
}

export type InventoryTransfersContent = typeof inventoryTransfers
