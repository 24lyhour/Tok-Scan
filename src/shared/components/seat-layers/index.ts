/**
 * Seat layer — a reusable floor plan (react-konva): tables with chairs that can be dragged,
 * chosen and zoomed. Used by the Tables page; ready for Orders and POS.
 *
 *   seat-layer.tsx          <SeatLayer> — the component to use (modes: edit · pick · view)
 *   seat-layer-canvas.tsx   the Konva drawing behind it (browser only, loaded on demand)
 *   seat-preview.tsx        <SeatPreview> — one table on its own (SVG), e.g. in an edit form
 *   geometry.ts             the room, shapes, snapping, auto-placing, chairs (pure, tested)
 *   types.ts                SeatLayerItem · SeatLayerMode · SeatLayerAction
 */
export { SeatLayer } from './seat-layer'
export { SeatPreview } from './seat-preview'
export {
     FLOOR,
     footprint,
     isSeatRotation,
     layoutSeats,
     nextRotation,
     placeOnFloor,
     SEAT_ROTATIONS,
     SEAT_SHAPES,
     seatMarks,
     TILE_SIZE,
     turn,
     type Placement,
     type Point,
     type SeatRotation,
     type SeatShape,
} from './geometry'
export type { SeatLayerAction, SeatLayerItem, SeatLayerMode, SeatMarker } from './types'
