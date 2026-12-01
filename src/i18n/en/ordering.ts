/** English — Module 1, customer QR ordering: the guest's table page. The source of truth. */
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
     }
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
     },
}
