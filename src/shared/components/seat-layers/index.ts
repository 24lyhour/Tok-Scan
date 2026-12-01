/**
 * Seat layer — a reusable floor plan (react-konva): tables with chairs that can be dragged,
 * chosen and zoomed. Used by the Tables page; ready for Orders and POS.
 *
 *   seat-layer.tsx          <SeatLayer> — the component to use (modes: edit · pick · view)
 *   seat-layer-canvas.tsx   the Konva drawing behind it (browser only, loaded on demand)
 *   geometry.ts             the room, shapes, snapping, auto-placing, chairs (pure, tested)
 *   types.ts                SeatLayerItem · SeatLayerMode · SeatLayerAction
 */
export { SeatLayer } from './seat-layer'
export {
     chairSpots,
     FLOOR,
     layoutSeats,
     placeOnFloor,
     SEAT_SHAPES,
     TILE_SIZE,
     type Point,
     type SeatShape,
} from './geometry'
export type { SeatLayerAction, SeatLayerItem, SeatLayerMode } from './types'
