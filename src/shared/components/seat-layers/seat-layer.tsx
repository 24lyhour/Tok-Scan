'use client'

import dynamic from 'next/dynamic'
import { useMemo, useState } from 'react'

import { useTranslations } from '@/i18n/client'
import { plural } from '@/shared/i18n/format'

import { layoutSeats, type Placement } from './geometry'
import type { SeatLayerAction, SeatLayerItem, SeatLayerMode } from './types'

// Konva draws on a <canvas>: browser only, and its code loads only where a seat layer is shown
const SeatLayerCanvas = dynamic(() => import('./seat-layer-canvas'), {
     ssr: false,
     loading: () => <div className="aspect-[3/2] w-full animate-pulse rounded-2xl bg-paper" />,
})

/**
 * THE seat layer — a floor plan of tables with chairs, for any screen (Tables, Orders, POS,
 * dashboard). Items stand where they were put (never-moved ones are placed automatically), in
 * their colour, with a caption. Texts come from the `common` namespace.
 *
 *   // Orders: choose a table to take an order
 *   <SeatLayer mode="pick" label="Floor plan of Indoor" items={items}
 *        action={{ label: (t) => `New order · ${t.label}`, icon: Plus, onAction: openOrder }} />
 *
 *   // Tables: move and edit (the caller saves the new spots)
 *   <SeatLayer mode="edit" label="…" items={items} onMove={save}
 *        action={{ label: (t) => `Edit ${t.label}`, icon: Pencil, onAction: edit }} />
 *
 * Selection is controlled with `selected` + `onSelect`, or kept inside when they're left out.
 * Zoom: the buttons, or Ctrl/⌘ + scroll (pinch on a trackpad).
 */
export function SeatLayer({
     items,
     label,
     mode = 'view',
     selected,
     onSelect,
     action,
     onMove,
     empty,
     fit,
}: {
     items: SeatLayerItem[]
     /** Accessible name, e.g. "Floor plan of Indoor" */
     label: string
     mode?: SeatLayerMode
     selected?: number | null
     onSelect?: (id: number | null) => void
     action?: SeatLayerAction
     /** edit mode: an item was dragged, moved with the keyboard or turned (floor units, on the grid) */
     onMove?: (id: number, to: Placement) => void
     /** Shown instead of the plan when there are no items */
     empty?: string
     /** First show the whole room (default) or zoom to the tables (narrow columns, e.g. Orders) */
     fit?: 'room' | 'items'
}) {
     const { m, locale } = useTranslations('common')
     const copy = m.seatLayer
     const [own, setOwn] = useState<number | null>(null)
     const chosen = selected === undefined ? own : selected
     const choose = (id: number | null) => {
          setOwn(id)
          onSelect?.(id)
     }

     const placed = useMemo(() => layoutSeats(items), [items])

     if (items.length === 0) {
          return (
               <p className="rounded-2xl bg-paper px-4 py-10 text-center text-sm text-ink-3">
                    {empty ?? copy.empty}
               </p>
          )
     }

     return (
          <SeatLayerCanvas
               items={placed}
               mode={mode}
               selected={chosen}
               label={label}
               labels={{
                    zoomIn: copy.zoomIn,
                    zoomOut: copy.zoomOut,
                    fit: copy.fit,
                    turn: copy.turn,
                    keys: mode === 'edit' && onMove ? copy.keys : copy.keysPick,
               }}
               captionOf={(item) => item.caption ?? plural(locale, item.seats, copy.seats)}
               action={action}
               onSelect={choose}
               onMove={onMove}
               fit={fit}
          />
     )
}
