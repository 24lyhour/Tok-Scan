# tables — Module 10: Tables & QR codes

Design: guide p.15 · Each table has its own QR code: `https://<domain>/r/<orgSlug>/t/<label>?k=<qrKey>`.

| Folder / file         | What                                                                                                              |
| --------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `collections/tables/` | `tables` — label (T01…), number, zone, seats, shape, floor position (`floor.x/y`), secret `qrKey`. Outlet-scoped. |
| `floor/`              | `/tables` floor plan: zone tabs, drag to move (react-konva, browser only), table drawer (zone · seats · shape)    |
| `codes/`              | QR codes tab: every table's QR code + the menu it opens; assign one, ticked ones or a whole zone (`assignMenu`)   |
| `floor/geometry.ts`   | snap to the grid, keep inside the room, place never-moved tables automatically (pure, tested)                     |
| `validation/`         | error codes · `table.schema` (drawer) · `position.schema` (a move)                                                |
| `qr.ts`               | `tableLabel`, `newQrKey`, `buildTableQrUrl`, `qrSvg` (one QR look everywhere)                                     |
| `components/`         | `QrCode` (QR drawn in the browser) · `TableStatusGrid` (dashboard)                                                |
| `status.ts`           | statuses + their colours (classes, and plain colours for the canvas)                                              |

The floor plan works in its own units (1200 × 800, 20-unit grid) and scales to the screen. The same
tables are also listed as buttons under the plan: a canvas can't be used with a keyboard or a screen reader.

Who can do what: members read; owner/admin create, change, move and delete (`@/modules/core`).
Changing `qrKey` invalidates printed codes. A table's menu (`menu`, null = Auto: the menu on now) is NOT in the QR link, so changing it never needs a reprint; it is the same field as Menu Management → menu drawer → Tables. Live table status comes with Module 1 (orders); until then every table is "Available".

Entry points: `index.ts` (pages + everything in rules) · `rules.ts` (browser-safe: constants, QR helpers, schemas, small components — for other modules) · `payload.ts` (collection, registry only).

## Reuse the floor plan (Orders, POS, dashboard…)

The drawing is a **global** component: `SeatLayer` in [`src/shared/components/seat-layers`](../../shared/components/seat-layers)
(react-konva, browser only). It knows nothing about tables or orders: each item has a colour and a
caption. This module only adds `toSeatItem` (a table → an item coloured by its status). Modes:
`edit` (drag + arrow keys, Tables page), `pick` (choose a table: Orders / POS), `view` (look only).

```tsx
// Server (page): the outlet's tables with positions
import { loadOutletTables } from '@/modules/tables'
const tables = await loadOutletTables(payload, outlet.id, qr)

// Client
import { SeatLayer } from '@/shared/components/seat-layers'
import { TableStatusLegend, toSeatItem } from '@/modules/tables/rules'
<SeatLayer
     mode="pick"
     label="Floor plan of Indoor"
     items={tables.map((t) => toSeatItem({ ...t, status: liveStatus(t.id), caption: bill(t.id) }))}
     action={{ label: (t) => `New order · ${t.label}`, icon: Plus, onAction: openOrder }}
/>
<TableStatusLegend labels={m.status} />
```

Selection is controlled (`selected` + `onSelect`) or kept inside. In `edit` mode the caller saves
moves (`onMove`), like `floor/components/floor-workspace.tsx` does. Texts: `common` → `seatLayer`.
