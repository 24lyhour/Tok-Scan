import 'server-only'

import type { Payload } from 'payload'

import { pickText } from '@/shared/i18n/translated-text'
import type { Locale } from '@/shared/i18n/locales'
import { relationId } from '@/shared/lib/payload'

import { isSeatRotation, TABLE_DEFAULTS } from '../collections/tables/constants'
import { buildTableQrUrl } from '../qr'
import type { FloorTable, FloorZone, MenuOption, Table } from '../types'

export type FloorData = {
     /** Every zone of this outlet, in table-number order (Indoor · 16, Terrace · 6 …) */
     zones: FloorZone[]
     /** The zone being shown */
     zone: string
     /** That zone's tables */
     tables: FloorTable[]
}

type QrLink = { origin: string; orgSlug: string }

const zoneOf = (t: Pick<Table, 'zone'>) => t.zone?.trim() || TABLE_DEFAULTS.zone

/** A database table → what the floor plan, the QR codes tab and the drawer use */
function toFloorTable(t: Table, qr: QrLink): FloorTable {
     const { x, y } = t.floor ?? {}
     return {
          id: t.id,
          label: t.label,
          number: t.number,
          zone: zoneOf(t),
          seats: t.seats ?? TABLE_DEFAULTS.seats,
          shape: t.shape ?? TABLE_DEFAULTS.shape,
          rotation: isSeatRotation(t.rotation) ? t.rotation : TABLE_DEFAULTS.rotation,
          position: typeof x === 'number' && typeof y === 'number' ? { x, y } : null,
          // The Orders module will set the live status; until then every table is free
          status: 'available',
          qrUrl: buildTableQrUrl(qr.origin, qr.orgSlug, t.label, t.qrKey),
          menu: relationId(t.menu) ?? null,
     }
}

/** Every active table of the outlet, in number order */
export async function loadOutletTables(
     payload: Payload,
     outletId: number,
     qr: QrLink,
): Promise<FloorTable[]> {
     const { docs } = await payload.find({
          collection: 'tables',
          where: { outlet: { equals: outletId }, active: { not_equals: false } },
          sort: 'number',
          pagination: false,
          depth: 0,
          overrideAccess: true,
     })
     return docs.map((t) => toFloorTable(t, qr))
}

/** The outlet's zones (in table-number order), the chosen one (default: the first) and its tables */
export function floorOf(tables: FloorTable[], wantedZone: string | undefined): FloorData {
     const counts = new Map<string, number>()
     for (const t of tables) counts.set(t.zone, (counts.get(t.zone) ?? 0) + 1)
     const zones = [...counts].map(([name, count]) => ({ name, tables: count }))
     const zone =
          zones.find((z) => z.name === wantedZone)?.name ?? zones[0]?.name ?? TABLE_DEFAULTS.zone
     return { zones, zone, tables: tables.filter((t) => t.zone === zone) }
}

/** The restaurant's menus for the "Menu" dropdowns, in their order, named in the reader's language */
export async function loadMenuOptions(
     payload: Payload,
     organizationId: number,
     locale: Locale,
): Promise<MenuOption[]> {
     const { docs } = await payload.find({
          collection: 'menus',
          where: { tenant: { equals: organizationId } },
          sort: 'sortOrder',
          pagination: false,
          depth: 0,
          overrideAccess: true,
     })
     return docs.map((m) => ({ id: m.id, name: pickText(m.name, locale) }))
}
