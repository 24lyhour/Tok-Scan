/** English — the floor plan (/tables, Module 10, guide p.15). The source of truth (km and zh must match it). */
import type { TableShape, TablesErrorCode, TableStatus } from '@/modules/tables/rules'
import type { PluralForms } from '@/shared/i18n/format'

export type TablesContent = {
     meta: { title: string }
     /** The page's tabs: floor plan · number of tables + QR codes */
     views: { label: string; floor: string; qr: string }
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
          moveFailed: string
          /** Button above the selected table */
          edit: string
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
          /** Which way the table faces (0° / 90° / 180° / 270°) */
          turn: string
          turnHint: string
          /** Live picture of the table, before saving */
          preview: string
          menu: string
          menuAuto: string
          menuHint: string
          qr: string
          qrHint: string
          save: string
          saving: string
          saved: string
     }
     /** QR codes tab: each table's QR code and the menu it opens */
     codes: {
          title: string
          hint: string
          menu: string
          /** "Auto": no menu of its own → the menu on now */
          auto: string
          /** Checkbox on a card. `{label}` */
          select: string
          selectAll: string
          /** Select a whole zone. `{zone}` */
          zone: string
          selected: PluralForms
          assignTo: string
          assign: string
          clear: string
          saved: string
          savedMany: PluralForms
          noMenus: string
          addMenus: string
     }
     status: Record<TableStatus, string>
     errors: Record<TablesErrorCode, string>
}

export const tables: TablesContent = {
     meta: { title: 'Tables' },
     views: { label: 'Tables page', floor: 'Tables', qr: 'QR codes' },
     floor: {
          zones: 'Zones',
          hint: 'Drag tables to arrange your floor · click a table to edit it · arrow keys move the selected table · Ctrl/⌘ + scroll to zoom',
          hintReadOnly: 'Only the owner or an admin can move and edit tables.',
          canvasLabel: 'Floor plan of {zone}',
          listLabel: 'Tables in {zone}',
          moveFailed: 'Couldn’t save the new spot. Please try again.',
          edit: 'Edit',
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
          shapes: {
               square: 'Square',
               round: 'Round',
               long: 'Long',
               oval: 'Oval',
               booth: 'Booth (sofa)',
               bar: 'Bar counter',
          },
          turn: 'Facing',
          turnHint: 'Turn it on the plan too: select the table, then press R or the turn button.',
          preview: 'Preview',
          menu: 'Menu',
          menuAuto: 'Auto: the menu on now',
          menuHint: 'Change it any time. The printed QR code keeps working.',
          qr: 'Table QR code',
          qrHint: 'Guests scan this to open the menu at this table.',
          save: 'Save table',
          saving: 'Saving…',
          saved: 'Table saved',
     },
     codes: {
          title: 'QR codes & menus',
          hint: 'Each table’s QR code opens its menu (Auto = the menu on now). Change a menu any time: printed codes keep working.',
          menu: 'Menu',
          auto: 'Auto',
          select: 'Select {label}',
          selectAll: 'Select all',
          zone: 'All in {zone}',
          selected: { one: '{count} table selected', other: '{count} tables selected' },
          assignTo: 'Menu for the selected tables',
          assign: 'Assign menu',
          clear: 'Clear',
          saved: 'Menu saved',
          savedMany: { one: '{count} table updated', other: '{count} tables updated' },
          noMenus: 'No menus yet: every table shows all your dishes.',
          addMenus: 'Create menus',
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
          menuInvalid: 'Choose one of your menus.',
          generic: 'Something went wrong. Please try again.',
     },
}
