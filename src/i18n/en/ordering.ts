/** English — Module 1, customer QR ordering: the guest's table page and the staff Orders page. */
import type { OrderingErrorCode, OrderStatus } from '@/modules/ordering/rules'
import type { PluralForms } from '@/shared/i18n/format'

export type OrderingContent = {
     guest: {
          /** `{label}` — "Table T07" on the menu */
          table: string
          /** Language switch (accessible name) */
          language: string
          /** Browser tab: `{restaurant}` */
          metaTitle: string
          /** The QR code is old, copied wrong or from another table */
          invalid: { title: string; body: string }
          /** Restaurant suspended / closed, or this branch closed. `{restaurant}` */
          unavailable: { title: string; body: string }
          /** `{name}` */
          add: string
          added: string
          required: string
          optional: string
          chooseOne: string
          chooseAny: string
          instructions: string
          instructionsPlaceholder: string
          fewer: string
          more: string
          /** `{price}` */
          addToCart: string
          viewCart: string
          items: PluralForms
          /** `{table}` */
          cartTitle: string
          /** `{name}` */
          remove: string
          emptyCart: { title: string; body: string; action: string }
          orderNote: string
          orderNotePlaceholder: string
          subtotal: string
          /** `{percent}` */
          serviceCharge: string
          vat: string
          estimated: string
          payLater: string
          /** A pay-first branch (decided 2026-12-08): the cart is a checkout */
          payFirstHint: string
          checkout: string
          checkoutTitle: string
          backToCart: string
          summary: string
          /** A held order (pay-first): not in the kitchen until paid */
          waitingPayment: string
          payNow: string
          send: string
          confirmTitle: string
          confirmBody: string
          sending: string
          keepEditing: string
          placedTitle: string
          placedBody: string
          /** `{table}` */
          ordersTitle: string
          live: string
          orderMore: string
          /** The bill (Module 3) */
          viewBill: string
          myOrders: string
          /** The owner's Preview as guest (ordering off) */
          previewBanner: string
          previewSend: string
          previewReal: string
          noOrders: string
          total: string
          /** The guest's words for each status */
          status: Record<OrderStatus, string>
     }
     staff: {
          /** An order with no table (POS takeaway) */
          takeaway: string
          /** An order with no table that eats here (the POS New sale Dining tab) */
          dining: string
          metaTitle: string
          tabs: {
               label: string
               new: string
               preparing: string
               ready: string
               served: string
               all: string
          }
          search: string
          floorLabel: string
          allTables: string
          showAll: string
          empty: string
          pickOrder: string
          /** `{label}` */
          table: string
          /** `{count}` minutes waiting */
          wait: string
          items: PluralForms
          /** The button for the next step, by the status it moves TO */
          next: Record<'confirmed' | 'preparing' | 'ready' | 'served' | 'completed', string>
          cancel: string
          cancelTitle: string
          cancelBody: string
          keep: string
          activity: string
          note: string
          subtotal: string
          serviceCharge: string
          vat: string
          total: string
          updated: string
          /** `{table}` */
          newOrder: string
          refresh: string
          closeTable: string
          /** Opens Billing with this table (Module 3) */
          takePayment: string
          /** Orders page banner: visits left open from earlier days (on the POS) */
          earlier: PluralForms
          earlierOpen: string
          billRequested: string
          /** `{table}` */
          closeTitle: string
          closeBody: string
          /** Why Close table is off */
          closeBusy: string
          closeUnpaid: string
          bill: string
          keepOpen: string
          /** `{table}` */
          closed: string
          /** Staff words for each status */
          status: Record<OrderStatus, string>
     }
     /** Kitchen display (Module 6, guide p.13): /kitchen, full screen */
     kitchen: {
          metaTitle: string
          /** Header: "Kitchen Display" */
          title: string
          /** `{org} · {branch}` */
          branch: string
          /** `{seconds}` — the green pill */
          live: string
          /** The three columns (region names) */
          columns: { new: string; preparing: string; ready: string }
          /** A column with no ticket */
          empty: { new: string; preparing: string; ready: string }
          /** `{number} · {items} · {source}` — "#0158 · 3 items · QR" (`{number}` has the #) */
          ticket: string
          /** Ticket's accessible name: `{number}`, `{table}` */
          ticketLabel: string
          /** `{number}` */
          ticketTakeaway: string
          ticketDining: string
          source: { qr: string; waiter: string }
          /** `{time}` — "0:42 elapsed" */
          elapsed: string
          /** `{time}` — "18:20 OVERDUE" */
          overdue: string
          /** The whole order's note */
          orderNote: string
          accept: string
          reject: string
          ready: string
          served: string
          /** Reject = cancel: `{number}` */
          rejectTitle: string
          rejectBody: string
          keep: string
          /** A dish line's done tick (accessible name): `{name}` */
          itemDone: string
          /** Ticks stay on this device only (first version) */
          itemDoneHint: string
          sound: { on: string; off: string }
          /** Back to the app: the owner → Orders, a staff device → My shift */
          back: { orders: string; myShift: string }
          /** Toast + flash on a new ticket: `{table}` */
          newTicket: string
          /** The 80 mm paper ticket (Settings → Printer) */
          paperTitle: string
          /** `{table}` */
          paperTable: string
          paperNone: string
          /** Print an order's kitchen ticket on a tap (the fallback when it didn't print) */
          paperPrint: string
          /** Auto print failed: tried again by itself */
          paperRetry: string
          /** Auto print failed again: print it by hand */
          paperFailed: string
          /** A tap's print failed */
          paperTapFailed: string
          /** `{number}` — "#0007" */
          newTakeaway: string
          newDining: string
     }
     /** Staff order pad on the POS (guide p.14 "Edit order"): walk-ins, guests without a phone */
     pad: {
          menu: string
          all: string
          categories: string
          search: string
          soldOut: string
          /** `{name}` */
          add: string
          /** The dish sheet's button on the POS — `{price}` */
          addToOrder: string
          /** On a dish's photo: it has choices (opens its sheet) */
          options: string
          /** `{count}` of this dish on the ticket */
          inTicket: string
          badges: { signature: string; bestseller: string }
          noDishes: string
          cart: string
          /** Heading of the ticket's unsent lines */
          newItems: string
          cartEmpty: string
          /** `{name}` */
          fewer: string
          /** `{name}` */
          more: string
          note: string
          notePlaceholder: string
          /** New sale (no table): the guest's name or number, optional */
          guestTag: string
          guestTagPlaceholder: string
          send: string
          /** No table: sent, then paid at once */
          sendCharge: string
          subtotal: string
          serviceCharge: string
          vat: string
          total: string
          /** A table with a bill already: the new items' own total */
          totalNew: string
          /** No table, sent then paid: `{number}` `{table}` */
          sentHeld: string
          /** Counter service (no Kitchen Display): served at once */
          addToBill: string
          chargeNow: string
          noteNoKitchen: string
          sending: string
          /** `{number}` `{table}` */
          sent: string
          noTable: string
     }
     errors: Record<OrderingErrorCode, string>
}

export const ordering: OrderingContent = {
     guest: {
          table: 'Table {label}',
          language: 'Language',
          metaTitle: '{restaurant} · Menu',
          invalid: {
               title: 'This QR code doesn’t work any more',
               body: 'It may be an old code. Please scan the QR code on your table again, or ask a member of staff.',
          },
          unavailable: {
               title: '{restaurant} isn’t open here right now',
               body: 'The menu can’t be opened at the moment. Please ask a member of staff.',
          },
          add: 'Add {name}',
          added: '{name} added',
          required: 'Required',
          optional: 'Optional',
          chooseOne: 'Choose 1',
          chooseAny: 'Choose any',
          instructions: 'Special instructions',
          instructionsPlaceholder: 'e.g. No chilli please',
          fewer: 'Fewer',
          more: 'More',
          addToCart: 'Add to cart · {price}',
          viewCart: 'View cart',
          items: { one: '{count} item', other: '{count} items' },
          cartTitle: 'Your cart · {table}',
          remove: 'Remove {name}',
          emptyCart: {
               title: 'Your cart is empty',
               body: 'Browse the menu and tap + to add dishes. Your order goes straight to the kitchen.',
               action: 'Browse menu',
          },
          orderNote: 'Note for the whole order',
          orderNotePlaceholder: 'e.g. We’re in a hurry',
          subtotal: 'Subtotal',
          serviceCharge: 'Service charge {percent}%',
          vat: 'VAT {percent}%',
          estimated: 'Estimated total',
          payLater: 'You’ll pay once at the end — all your orders join one bill.',
          payFirstHint: 'Pay first: the kitchen starts as soon as your payment is confirmed.',
          checkout: 'Checkout',
          checkoutTitle: 'Checkout',
          backToCart: 'Back to cart',
          summary: 'Your order',
          waitingPayment: 'Waiting for payment',
          payNow: 'Pay now',
          send: 'Send order',
          confirmTitle: 'Send order to the kitchen?',
          confirmBody: 'You can’t change it once the kitchen accepts it.',
          sending: 'Sending…',
          keepEditing: 'Keep editing',
          placedTitle: 'Order placed!',
          placedBody: 'The kitchen has your order. This page updates by itself as it’s prepared.',
          ordersTitle: 'Your orders · {table}',
          live: 'Live',
          orderMore: 'Order more',
          viewBill: 'View bill',
          myOrders: 'My orders',
          previewBanner: 'Preview — this is what guests see. Orders are not sent to the kitchen.',
          previewSend: 'Preview: ordering is off',
          previewReal: 'Order for real →',
          noOrders: 'No orders yet.',
          total: 'Total',
          status: {
               pending: 'Sent — waiting for the kitchen',
               confirmed: 'Accepted by the kitchen',
               preparing: 'Being prepared',
               ready: 'Ready — on its way to you',
               served: 'Served',
               completed: 'Paid',
               cancelled: 'Cancelled',
          },
     },
     staff: {
          takeaway: 'Takeaway',
          dining: 'Dine-in',
          metaTitle: 'Orders',
          tabs: {
               label: 'Order status',
               new: 'New',
               preparing: 'Preparing',
               ready: 'Ready',
               served: 'Served',
               all: 'All today',
          },
          search: 'Order, table or dish',
          floorLabel: 'Floor plan of {zone}',
          allTables: 'All tables',
          showAll: 'Show all tables',
          empty: 'No orders here.',
          pickOrder: 'Choose an order to see it here.',
          table: 'Table {label}',
          wait: '{count} min',
          items: { one: '{count} item', other: '{count} items' },
          next: {
               confirmed: 'Accept',
               preparing: 'Start preparing',
               ready: 'Mark ready',
               served: 'Mark served',
               completed: 'Complete',
          },
          cancel: 'Cancel order',
          cancelTitle: 'Cancel this order?',
          cancelBody: 'The guest will see it as cancelled. This can’t be undone.',
          keep: 'Keep order',
          activity: 'Activity',
          note: 'Note',
          subtotal: 'Subtotal',
          serviceCharge: 'Service charge',
          vat: 'VAT',
          total: 'Total',
          updated: 'Order updated',
          newOrder: 'New order · {table}',
          refresh: 'Updates every 10 seconds',
          closeTable: 'Close table',
          takePayment: 'Take payment',
          earlier: {
               one: 'One visit was left open from an earlier day: it is not shown here.',
               other: '{count} visits were left open from earlier days: they are not shown here.',
          },
          earlierOpen: 'Settle them on the POS',
          billRequested: 'Bill requested',
          closeTitle: 'Close {table}?',
          closeBody:
               'The guests have left with nothing to pay: the table is free for the next guests, who won’t see these orders.',
          closeBusy: 'Finish or cancel its waiting, cooking and ready orders first.',
          closeUnpaid: 'Take payment first: the table closes by itself once its bill is paid.',
          bill: 'Running bill',
          keepOpen: 'Not yet',
          closed: '{table} is free again',
          status: {
               pending: 'New',
               confirmed: 'Accepted',
               preparing: 'Preparing',
               ready: 'Ready',
               served: 'Served',
               completed: 'Completed',
               cancelled: 'Cancelled',
          },
     },
     kitchen: {
          metaTitle: 'Kitchen display',
          title: 'Kitchen Display',
          branch: '{org} · {branch}',
          live: 'Live · synced {seconds}s ago',
          columns: { new: 'New orders', preparing: 'Preparing', ready: 'Ready to serve' },
          empty: {
               new: 'No new orders. New ones appear here with a sound.',
               preparing: 'Nothing cooking.',
               ready: 'Nothing waiting to be served.',
          },
          ticket: '{number} · {items} · {source}',
          ticketTakeaway: 'Order {number} · Takeaway',
          ticketDining: 'Order {number} · Dine-in',
          ticketLabel: 'Order {number} · Table {table}',
          source: { qr: 'QR', waiter: 'Waiter' },
          elapsed: '{time} elapsed',
          overdue: '{time} OVERDUE',
          orderNote: 'Order note',
          accept: 'Accept',
          reject: 'Reject',
          ready: 'Mark ready',
          served: 'Served',
          rejectTitle: 'Reject order {number}?',
          rejectBody: 'The guest will see it as cancelled. This can’t be undone.',
          keep: 'Keep order',
          itemDone: '{name} done',
          itemDoneHint: 'Tap a dish to tick it off (on this screen only).',
          sound: { on: 'Sound on', off: 'Sound off' },
          back: { orders: 'Orders', myShift: 'My shift' },
          newTakeaway: 'New takeaway · {number}',
          newDining: 'New dine-in · {number}',
          newTicket: 'New order · Table {table}',
          paperTitle: 'Kitchen ticket',
          paperTable: 'Table {table}',
          paperNone: 'No orders to print.',
          paperPrint: 'Kitchen ticket',
          paperRetry: 'A kitchen ticket didn’t print. Trying again…',
          paperFailed:
               'A kitchen ticket didn’t print. Check the internet and the printer, then open the order in Orders (or POS → Orders) and tap Kitchen ticket.',
          paperTapFailed: 'The kitchen ticket didn’t print. Check the internet and try again.',
     },
     pad: {
          menu: 'Menu',
          all: 'All',
          categories: 'Categories',
          search: 'Search dishes',
          soldOut: 'Sold out',
          options: 'Options',
          inTicket: '{count} on the ticket',
          badges: { signature: 'Signature', bestseller: 'Best seller' },
          add: 'Add {name}',
          addToOrder: 'Add to order · {price}',
          noDishes: 'No dishes to sell yet: add them in Menu Management.',
          cart: 'Order',
          newItems: 'New items',
          cartEmpty: 'Nothing added yet.',
          fewer: 'One fewer {name}',
          more: 'One more {name}',
          note: 'Note for the kitchen',
          notePlaceholder: 'e.g. Allergies, serve together',
          guestTag: 'Name or number (optional)',
          guestTagPlaceholder: 'e.g. Dara, No. 12',
          send: 'Send to kitchen',
          sendCharge: 'Send & charge',
          subtotal: 'Subtotal',
          serviceCharge: 'Service charge',
          vat: 'VAT',
          total: 'Total',
          totalNew: 'New items total',
          sentHeld: 'Order #{number} saved · the kitchen gets it once paid',
          addToBill: 'Add to bill',
          chargeNow: 'Charge',
          noteNoKitchen: 'Note',
          sending: 'Sending…',
          sent: 'Order #{number} sent · {table}',
          noTable: 'This table isn’t taking orders. Pick another one.',
     },
     errors: {
          invalidTable:
               'This QR code doesn’t work any more. Please scan the code on your table again.',
          unavailable:
               'The restaurant isn’t taking orders right now. Please ask a member of staff.',
          dishUnavailable:
               'A dish in your cart is sold out or no longer on the menu. Please remove it.',
          optionsInvalid: 'Please choose the options for each dish again.',
          tooMany: 'You’ve just sent several orders. Please wait a minute, or ask a member of staff.',
          emptyCart: 'Your cart is empty.',
          statusInvalid: 'This order can’t be changed like that any more.',
          tableBusy:
               'This table still has orders waiting, cooking or ready. Finish or cancel them first.',
          unpaid: 'This table has served orders not paid yet. Take payment on Billing: the table closes by itself.',
          generic: 'Something went wrong. Please try again.',
     },
}
