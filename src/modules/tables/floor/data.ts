import 'server-only'

import type { Payload } from 'payload'

import { TABLE_DEFAULTS } from '../collections/tables/constants'
import { buildTableQrUrl } from '../qr'
import type { FloorTable, FloorZone, Table } from '../types'

export type FloorData = {
     /** Every zone of this outlet, in table-number order (Indoor · 16, Terrace · 6 …) */
     zones: FloorZone[]
     /** The zone being shown */
     zone: string
     /** That zone's tables */
     tables: FloorTable[]
}

const zoneOf = (t: Pick<Table, 'zone'>) => t.zone?.trim() || TABLE_DEFAULTS.zone

/** A database table → what the floor plan and its drawer use */
function toFloorTable(t: Table, qr: { origin: string; orgSlug: string }): FloorTable {
     const { x, y } = t.floor ?? {}
     return {
          id: t.id,
          label: t.label,
          number: t.number,
          zone: zoneOf(t),
          seats: t.seats ?? TABLE_DEFAULTS.seats,
          shape: t.shape ?? TABLE_DEFAULTS.shape,
          position: typeof x === 'number' && typeof y === 'number' ? { x, y } : null,
          // The Orders module will set the live status; until then every table is free
          status: 'available',
          qrUrl: buildTableQrUrl(qr.origin, qr.orgSlug, t.label, t.qrKey),
     }
}

/** The outlet's floor plan: its zones, and the tables of the chosen zone (default: the first). */
export async function loadFloor(
     payload: Payload,
     outletId: number,
     qr: { origin: string; orgSlug: string },
     wantedZone: string | undefined,
): Promise<FloorData> {
     const { docs } = await payload.find({
          collection: 'tables',
          where: { outlet: { equals: outletId }, active: { not_equals: false } },
          sort: 'number',
          pagination: false,
          depth: 0,
          overrideAccess: true,
     })

     const counts = new Map<string, number>()
     for (const t of docs) counts.set(zoneOf(t), (counts.get(zoneOf(t)) ?? 0) + 1)
     const zones = [...counts].map(([name, tables]) => ({ name, tables }))
     const zone =
          zones.find((z) => z.name === wantedZone)?.name ?? zones[0]?.name ?? TABLE_DEFAULTS.zone

     return {
          zones,
          zone,
          tables: docs.filter((t) => zoneOf(t) === zone).map((t) => toFloorTable(t, qr)),
     }
}
