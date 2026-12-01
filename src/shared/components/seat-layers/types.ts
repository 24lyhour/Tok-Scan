import type { LucideIcon } from 'lucide-react'

import type { Point, SeatRotation, SeatShape } from './geometry'

/**
 * One thing on the seat layer — usually a restaurant table. Knows nothing about orders or
 * statuses: the caller gives its colour and caption.
 */
export type SeatLayerItem = {
     id: number
     /** Big text in the middle, e.g. "T07" */
     label: string
     shape: SeatShape
     /** How many chairs to draw around it */
     seats: number
     /** Saved spot (floor units, its box's top-left); null = never moved (placed automatically) */
     position: Point | null
     /** Which way it faces (default 0°) */
     rotation?: SeatRotation
     /** Outline and tint, any CSS colour (e.g. a status colour from `COLORS`) */
     color: string
     /** Second line under the label; default "4 seats" (e.g. an open bill "$27.50") */
     caption?: string
     /**
      * A flag above the item with a line down to it — "this table needs you" (e.g. a new order):
      * its text ("New · 2 min"), colour, and whether it pulses (pulsing stops for reduced motion).
      */
     marker?: SeatMarker
}

export type SeatMarker = {
     text: string
     color: string
     /** Text colour on the flag (default white; use ink on light colours like saffron) */
     textColor?: string
     pulse?: boolean
}

/**
 * How the seat layer behaves:
 *   edit — drag items, arrow keys move the chosen one (Shift = 5 steps), R turns it
 *   pick — click or arrow keys choose an item; Enter / the action button acts on it
 *   view — look only (and choose one, to see which)
 */
export type SeatLayerMode = 'edit' | 'pick' | 'view'

/** The button above the chosen item — also Enter and double-click (Edit, New order, Open bill…) */
export type SeatLayerAction = {
     /** Button text for this item, e.g. "Edit T03" */
     label: (item: SeatLayerItem) => string
     icon?: LucideIcon
     onAction: (id: number) => void
}
