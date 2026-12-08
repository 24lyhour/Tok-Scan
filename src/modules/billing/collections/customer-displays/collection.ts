import type { CollectionConfig } from 'payload'

import { nobody } from '@/modules/core/payload'

/**
 * Customer displays (Module 4 spec §4b, decided 2026-12-08): what each till's customer display
 * shows — the POS ticket (dishes, options, totals), the ABA payment waiting, just paid. One row per
 * till (`till`: the POS device's code), saved by the POS as the cashier works, read by the display
 * on any device of the branch (a tablet facing the customer). Outlet-scoped; only tok-scan's
 * server reads and writes it.
 */
export const CustomerDisplays: CollectionConfig = {
     slug: 'customer-displays',
     admin: { hidden: true },
     access: { read: nobody, create: nobody, update: nobody, delete: nobody },
     fields: [
          {
               name: 'outlet',
               type: 'relationship',
               relationTo: 'outlets',
               required: true,
               index: true,
          },
          { name: 'till', type: 'text', required: true, index: true },
          /** The display's feed (`DisplayFeed`), as the POS sent it */
          { name: 'feed', type: 'json', required: true },
          /** The POS's own time of this feed: the display shows the newest */
          { name: 'at', type: 'number', required: true },
     ],
}
