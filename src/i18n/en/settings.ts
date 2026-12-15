/** English — the source of truth for Settings (Module 13): km and zh must match it. */
import type { SettingsErrorCode } from '@/modules/settings'

export const settings = {
     meta: {
          profile: 'Restaurant profile',
          menu: 'Guest menu',
          service: 'Kitchen & service',
          shifts: 'Shifts & accounting',
          notifications: 'Notifications',
     },
     nav: 'Settings sections',
     tabs: {
          profile: 'Profile',
          menu: 'Guest menu',
          service: 'Service',
          shifts: 'Shifts',
          payments: 'Payments',
          rates: 'Rates & taxes',
          billing: 'Plan & billing',
          notifications: 'Notifications',
     },
     preview: 'See it on your menu',
     save: 'Save changes',
     saving: 'Saving…',
     saved: 'Saved',
     readOnly: 'Only the owner or an admin can change these settings.',
     profile: {
          title: 'Restaurant profile',
          subtitle:
               'Your logo, cover, description and social links — the same for every branch. Guests see them on your menu.',
          brand: 'Logo & cover',
          about: 'About',
          social: 'Social links',
          socialHint:
               'A link (https://…) or @handle. Guests see the icons at the bottom of the menu.',
          socialPlaceholder: {
               facebook: 'https://facebook.com/yourpage',
               instagram: '@yourrestaurant',
               tiktok: '@yourrestaurant',
               telegram: '@yourrestaurant',
          },
          logo: 'Logo',
          logoHint: 'Square, at least 512 px · JPG, PNG or WebP · max 10 MB',
          cover: 'Cover photo',
          coverHint: 'Wide photo, about 1600 × 900 · max 10 MB',
          choose: 'Choose',
          replace: 'Replace',
          remove: 'Remove',
          descriptionEn: 'Description (English)',
          descriptionPlaceholder: 'e.g. Modern Khmer kitchen on Street 240',
          descriptionKm: 'Khmer description',
          descriptionZh: 'Chinese description',
     },
     menu: {
          title: 'Guest menu',
          subtitle: 'The defaults for the menu guests open from the table QR — for every branch.',
          design: 'Default design',
          designHint: 'The template guests see. Compare them all in Menu design.',
          designLabel: 'Design',
          lockedOption: '{name} — ✦ Growth plan',
          language: 'Default language',
          languageHint: 'The language guests see first. They can switch to another one.',
          prices: 'Prices',
          showKhr: 'Show prices in Riel too',
          showKhrHint: 'e.g. {example} (this branch: 1 USD = {rate} KHR)',
     },
     service: {
          title: 'Kitchen & service',
          subtitle: 'How orders reach the kitchen at this branch.',
          kitchen: 'Kitchen Display',
          kitchenNote: 'For this branch ({branch}) only: each branch sets its own.',
          kitchenLabel: 'Send orders to the Kitchen Display',
          kitchenOn:
               'On: the kitchen accepts each order, cooks it and marks it ready, then it is served. A table’s bill can be charged once everything is served.',
          kitchenOff:
               'Off, counter service (coffee shop, bakery): orders taken on the POS are served at once and charged straight away. QR orders still wait on the Orders page for staff to accept. Kitchen display leaves the menu.',
          tables: 'Tables',
          tablesLabel: 'Seat guests at tables on the POS',
          tablesOn:
               'On: the POS shows your tables. Pick the guest’s table, and the table’s bill is paid at the end.',
          tablesOff:
               'Off, guests sit where they like: the POS shows no tables. Every sale is a New sale, Dine-in or Takeaway, paid first. Guests can still order from a table’s QR code.',
          guestPay: 'Guest payment',
          guestPayLabel: 'Guests pay before the kitchen',
          guestPayOn:
               'On (café, fast food): a guest’s QR order is a checkout. They pay by KHQR or ABA Pay, and the kitchen gets it once the bank confirms. Cash or card: it waits on the POS until you take the money.',
          guestPayOff:
               'Off: guests order, eat, then pay once at the end. All their orders join one bill.',
     },
     shifts: {
          title: 'Shifts & accounting',
          subtitle:
               'Your work shifts and account codes for the Sales summary report. Each new order is filed in the shift it was placed in.',
          restaurant: 'Restaurant shifts',
          restaurantHint:
               'Up to 6 shifts, used by every branch unless it sets its own. Turn a shift off to stop using it. The first shift starts the business day; a shift may end after midnight.',
          shift: 'Shift {n}',
          name: 'Name',
          placeholders: ['Morning', 'Afternoon', 'Night'] as string[],
          addShift: 'Add shift',
          starts: 'Starts',
          ends: 'Ends',
          active: 'In use',
          overnight: 'Ends after midnight (next day)',
          noneOn: 'No shift in use: the whole business day is one shift, "All day".',
          branch: 'This branch: {name}',
          branchHint: "Use the restaurant's shifts, or give this branch its own.",
          modes: {
               restaurant: "Use the restaurant's shifts",
               own: 'Own shifts for this branch',
          },
          accounts: 'Account codes',
          accountsHint:
               "For the Sales summary's journal. Each business day: Payments clearing (debit) = Sales revenue + Service charge income + VAT payable (credits). Use your accountant's codes.",
          accountNames: {
               clearing: 'Payments clearing',
               sales: 'Sales revenue',
               serviceCharge: 'Service charge income',
               vat: 'VAT payable',
          },
     },
     /** Settings → Notifications: Telegram alerts */
     notifications: {
          title: 'Notifications',
          subtitle: 'Get an alert in your Telegram group when something happens at the restaurant.',
          telegram: 'Telegram',
          telegramNote: 'Alerts go to one Telegram group of yours, for every outlet.',
          steps: {
               add: 'Create a Telegram group (or use one you have) and add {bot} to it.',
               addNoName:
                    'Create a Telegram group (or use one you have) and add tok-scan’s bot to it.',
               chatId: 'Find the group’s chat ID: add @RawDataBot to the group for a moment, copy the number after "chat": "id", then remove it. Paste it below.',
               test: 'Tap Send a test message, then Save changes.',
          },
          chatId: 'Group chat ID',
          chatIdHint: 'Most groups start with -100, e.g. -1001234567890. Empty: no alerts.',
          topicId: 'Topic ID (optional)',
          topicIdHint: 'Only for a group with topics. Empty: the General topic.',
          alerts: 'Alerts',
          payments: 'Guest payments',
          paymentsHint:
               'Each bill paid, at the counter or online, as a receipt: the dishes, totals, how it was paid and who took it.',
          refunds: 'Refunds',
          refundsHint:
               'Each refund, the moment money is given back: how much, how, why, who did it and the manager who approved it.',
          test: 'Send a test message',
          testing: 'Sending…',
          testSent: 'Sent. Check your Telegram group.',
          testFailed: 'Not sent. Telegram said: {message}',
          stateNew: 'Not set up yet',
          stateLocked: 'Locked',
          stateUnlocked: 'Unlocked · changing',
          change: 'Unlock to change',
          cancel: 'Cancel and lock',
          saveAndLock: 'Save and lock',
          lockAfterSave:
               'After you save, these settings are locked so nobody changes where alerts go by mistake.',
          lockedNote: 'Locked so nobody changes where alerts go by mistake. Unlock to change.',
          testNeedsChat: 'Enter the group chat ID first.',
          notReady:
               'Telegram alerts aren’t switched on for tok-scan yet. Contact the tok-scan team.',
          /** The messages the bot sends (in the restaurant's language) */
          message: {
               paid: '{amount} paid',
               table: 'Table {label}',
               more: '+{count} more items',
               receipt: 'View receipt',
               refunded: '{amount} refunded',
               reason: 'Reason: {reason}',
               approvedBy: 'Approved by {name}',
               soFar: 'Refunded so far {refunded} of {paid}',
               whole: 'Whole bill refunded ({paid})',
               by: 'By {name}',
               testTitle: 'tok-scan is connected',
               test: '{restaurant} will send its alerts to this chat.',
          },
     },
     errors: {
          templateLocked: 'This design is available from the Growth plan.',
          tooLong: 'This is too long.',
          photoType: 'Use a JPG, PNG or WebP image.',
          photoSize: 'The image must be 10 MB or smaller.',
          linkInvalid: 'Enter a link (https://…) or an @handle.',
          shiftName: 'Give the shift a name.',
          shiftReserved:
               '"All day" and "Outside shifts" are kept for the reports. Choose another name.',
          shiftOverlap: 'Shifts overlap: each one must start after the one before it ends.',
          shiftTooLong: 'Together the shifts run longer than one day (24 hours).',
          accountCode: 'Use up to 20 letters, digits, dots or dashes.',
          telegramChatId: 'Enter the group’s chat ID, e.g. -1001234567890 (or a channel’s @name).',
          telegramTopicId: 'Enter the topic’s number, or leave it empty.',
          generic: 'Something went wrong. Please try again.',
     } satisfies Record<SettingsErrorCode, string>,
}

export type SettingsContent = typeof settings
