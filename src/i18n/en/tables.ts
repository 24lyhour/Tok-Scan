/** English — the floor plan (/tables, Module 10, guide p.15). The source of truth (km and zh must match it). */
import type { TableShape, TablesErrorCode, TableStatus } from '@/modules/tables/rules'
import type { PluralForms } from '@/shared/i18n/format'

export type TablesContent = {
     meta: { title: string }
     floor: {
          /** Accessible name of the zone tabs */
          zones: string
          /** Under the plan (owner / admin) */
          hint: string
          /** Under the plan (other staff: can't move tables) */
          hintReadOnly: string
          /** `{zone}` */
          canvasLabel: string
          /** Keyboard / screen-reader list of the zone's tables. `{zone}` */
          listLabel: string
          seats: PluralForms
          moveFailed: string
          empty: string
          printAll: string
          /** Heading of the "how many tables" form under the plan */
          manage: string
     }
     form: {
          /** `{label}` */
          title: string
          zone: string
          zonePlaceholder: string
          seats: string
          fewer: string
          more: string
          shape: string
          shapes: Record<TableShape, string>
          qr: string
          qrHint: string
          save: string
          saving: string
          saved: string
     }
     status: Record<TableStatus, string>
     errors: Record<TablesErrorCode, string>
}

export const tables: TablesContent = {
     meta: { title: 'Tables' },
     floor: {
          zones: 'Zones',
          hint: 'Drag tables to rearrange the floor plan · double-click to edit',
          hintReadOnly: 'Only the owner or an admin can move and edit tables.',
          canvasLabel: 'Floor plan of {zone}',
          listLabel: 'Tables in {zone}',
          seats: { one: '{count} seat', other: '{count} seats' },
          moveFailed: 'Couldn’t save the new spot. Please try again.',
          empty: 'No tables yet. Add them below.',
          printAll: 'Print all QR',
          manage: 'Number of tables',
     },
     form: {
          title: 'Table {label}',
          zone: 'Zone',
          zonePlaceholder: 'Indoor, Terrace, VIP…',
          seats: 'Seats',
          fewer: 'Fewer seats',
          more: 'More seats',
          shape: 'Shape',
          shapes: { square: 'Square', round: 'Round', long: 'Long' },
          qr: 'Table QR code',
          qrHint: 'Guests scan this to open the menu at this table.',
          save: 'Save table',
          saving: 'Saving…',
          saved: 'Table saved',
     },
     status: {
          available: 'Available',
          occupied: 'Occupied',
          ordering: 'Ordering',
          awaiting: 'Awaiting payment',
     },
     errors: {
          required: 'Please choose one.',
          tooLong: 'That’s too long.',
          seatsInvalid: 'Seats must be a whole number from 1 to 40.',
          generic: 'Something went wrong. Please try again.',
     },
}
