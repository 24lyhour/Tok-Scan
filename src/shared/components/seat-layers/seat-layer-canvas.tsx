'use client'

import type { Context } from 'konva/lib/Context'
import type { KonvaEventObject } from 'konva/lib/Node'
import type { Shape as KonvaShape } from 'konva/lib/Shape'
import { Maximize2, Minus, Plus } from 'lucide-react'
import { type KeyboardEvent, useEffect, useRef, useState } from 'react'
import { Circle, Group, Layer, Rect, Shape, Stage, Text } from 'react-konva'

import { COLORS } from '@/shared/config/colors'
import { cn } from '@/shared/lib/utils'

import { CHAIR, chairSpots, FLOOR, placeOnFloor, type Point, TILE_SIZE } from './geometry'
import type { SeatLayerAction, SeatLayerItem, SeatLayerMode } from './types'

export type PlacedItem = SeatLayerItem & { at: Point }

/** Floor dots every 2 grid steps */
const DOT_STEP = FLOOR.grid * 2
/** Zoom: 1 = the whole room fits the box */
const ZOOM = { min: 1, max: 3, step: 1.25 } as const

type View = { zoom: number; x: number; y: number }
const FIT: View = { zoom: 1, x: 0, y: 0 }

/** The dotted floor, drawn in one go (hundreds of separate dots would be slow) */
function drawDots(ctx: Context, shape: KonvaShape) {
     ctx.beginPath()
     for (let x = DOT_STEP; x < FLOOR.width; x += DOT_STEP) {
          for (let y = DOT_STEP; y < FLOOR.height; y += DOT_STEP) {
               ctx.moveTo(x + 1.6, y)
               ctx.arc(x, y, 1.6, 0, Math.PI * 2)
          }
     }
     ctx.fillShape(shape)
}

/**
 * The drawing behind <SeatLayer> — a Konva canvas (browser only) in floor units (1200 × 800),
 * scaled to the box. Use <SeatLayer>, not this. Items have chairs and their colour.
 *
 * Every mode: click chooses a table, Esc lets go, zoom with the buttons or Ctrl/⌘ + scroll (pinch
 * on a trackpad), and drag the floor to look around when zoomed in. The chosen table's `action`
 * button sits above it (also Enter, and double-click).
 *   edit — drag a table (snaps to the grid as it moves, stays in the room); arrows move the chosen
 *          table (Shift = 5 steps)
 *   pick / view — arrows choose the next / previous table
 */
export default function SeatLayerCanvas({
     items,
     mode,
     selected,
     label,
     labels,
     captionOf,
     action,
     onSelect,
     onMove,
}: {
     items: PlacedItem[]
     mode: SeatLayerMode
     selected: number | null
     /** Accessible name of the plan */
     label: string
     labels: { zoomIn: string; zoomOut: string; fit: string; keys: string }
     captionOf: (item: SeatLayerItem) => string
     action?: SeatLayerAction
     onSelect: (id: number | null) => void
     onMove?: (id: number, to: Point) => void
}) {
     const box = useRef<HTMLDivElement>(null)
     const [width, setWidth] = useState(0)
     const [font, setFont] = useState('sans-serif')
     const [view, setView] = useState<View>(FIT)
     const [hovered, setHovered] = useState<number | null>(null)
     const [dragging, setDragging] = useState<number | null>(null)
     const canMove = mode === 'edit' && Boolean(onMove)

     // Fit the room to the box, and follow the box when the window is resized
     useEffect(() => {
          const el = box.current
          if (!el) return
          const observer = new ResizeObserver(([entry]) => {
               setWidth(entry?.contentRect.width ?? 0)
               setView(FIT)
          })
          observer.observe(el)
          // The canvas draws its own text: use the page's font (Khmer / Chinese included)
          setFont(getComputedStyle(el).fontFamily || 'sans-serif')
          return () => observer.disconnect()
     }, [])

     const base = width / FLOOR.width
     const height = FLOOR.height * base
     const scale = base * view.zoom

     /** Keep the zoomed room covering the box (no empty space past its walls) */
     const clampView = (v: View): View => ({
          zoom: v.zoom,
          x: Math.min(0, Math.max(width - FLOOR.width * base * v.zoom, v.x)),
          y: Math.min(0, Math.max(height - FLOOR.height * base * v.zoom, v.y)),
     })
     /** Zoom keeping the floor point under `at` (box pixels) still */
     const zoomAt = (zoom: number, at: Point = { x: width / 2, y: height / 2 }) => {
          const next = Math.min(ZOOM.max, Math.max(ZOOM.min, zoom))
          const floor = { x: (at.x - view.x) / scale, y: (at.y - view.y) / scale }
          setView(
               clampView({
                    zoom: next,
                    x: at.x - floor.x * base * next,
                    y: at.y - floor.y * base * next,
               }),
          )
     }

     const onWheel = (e: KonvaEventObject<WheelEvent>) => {
          // Plain scrolling scrolls the page; Ctrl/⌘ + scroll (and trackpad pinch) zooms
          if (!e.evt.ctrlKey && !e.evt.metaKey) return
          e.evt.preventDefault()
          const pointer = e.target.getStage()?.getPointerPosition() ?? undefined
          zoomAt(view.zoom * (e.evt.deltaY < 0 ? 1.1 : 1 / 1.1), pointer)
     }

     const cursor = (e: KonvaEventObject<MouseEvent>, value: string) => {
          const stage = e.target.getStage()
          if (stage) stage.container().style.cursor = value
     }

     const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
          const index = items.findIndex((t) => t.id === selected)
          const table = items[index]
          if (e.key === 'Escape') return onSelect(null)
          if (e.key === 'Enter' && table && action) {
               e.preventDefault()
               return action.onAction(table.id)
          }
          if (!e.key.startsWith('Arrow') || items.length === 0) return
          e.preventDefault()

          // Edit: arrows move the chosen table one grid step (Shift: 5)
          if (canMove && table && onMove) {
               const step = FLOOR.grid * (e.shiftKey ? 5 : 1)
               const by: Record<string, Point> = {
                    ArrowLeft: { x: -step, y: 0 },
                    ArrowRight: { x: step, y: 0 },
                    ArrowUp: { x: 0, y: -step },
                    ArrowDown: { x: 0, y: step },
               }
               const d = by[e.key] ?? { x: 0, y: 0 }
               return onMove(
                    table.id,
                    placeOnFloor({ x: table.at.x + d.x, y: table.at.y + d.y }, table.shape),
               )
          }
          // Otherwise arrows choose the next / previous table (the first one to start)
          const forward = e.key === 'ArrowRight' || e.key === 'ArrowDown'
          const next = index === -1 ? 0 : (index + (forward ? 1 : -1) + items.length) % items.length
          onSelect(items[next]?.id ?? null)
     }

     const chosen = items.find((t) => t.id === selected)
     const chosenSize = chosen ? TILE_SIZE[chosen.shape] : null
     const ActionIcon = action?.icon

     return (
          <div
               ref={box}
               role="application"
               aria-label={label}
               aria-roledescription="floor plan"
               aria-describedby="floor-keys"
               tabIndex={0}
               onKeyDown={onKeyDown}
               className="relative w-full overflow-hidden rounded-2xl bg-paper outline-none focus-visible:ring-3 focus-visible:ring-brand-300"
               style={{ aspectRatio: `${FLOOR.width} / ${FLOOR.height}` }}
          >
               <p id="floor-keys" className="sr-only">
                    {labels.keys}
               </p>
               {width > 0 && (
                    <Stage
                         width={width}
                         height={height}
                         scaleX={scale}
                         scaleY={scale}
                         x={view.x}
                         y={view.y}
                         // Zoomed in: drag the floor to look around
                         draggable={view.zoom > 1}
                         dragBoundFunc={(pos) => clampView({ ...view, ...pos })}
                         onDragEnd={(e) => {
                              if (e.target !== e.target.getStage()) return
                              setView(clampView({ ...view, ...e.target.position() }))
                         }}
                         onWheel={onWheel}
                         // Click on the empty floor lets go of the table
                         onMouseDown={(e) => e.target === e.target.getStage() && onSelect(null)}
                         onTouchStart={(e) => e.target === e.target.getStage() && onSelect(null)}
                    >
                         <Layer listening={false}>
                              <Rect
                                   width={FLOOR.width}
                                   height={FLOOR.height}
                                   fill={COLORS.paper}
                                   stroke={COLORS.line}
                                   strokeWidth={2}
                                   cornerRadius={16}
                              />
                              <Shape sceneFunc={drawDots} fill={COLORS['ink-3']} opacity={0.35} />
                         </Layer>
                         <Layer>
                              {items.map((t) => {
                                   const { width: w, height: h } = TILE_SIZE[t.shape]
                                   const color = t.color
                                   const isSelected = t.id === selected
                                   const lifted = isSelected || t.id === hovered
                                   const top = {
                                        fill: 'white',
                                        stroke: isSelected ? COLORS['brand-500'] : color,
                                        strokeWidth: isSelected ? 4 : 2,
                                        shadowColor: COLORS.ink,
                                        shadowOpacity:
                                             t.id === dragging ? 0.28 : lifted ? 0.16 : 0.06,
                                        shadowBlur: t.id === dragging ? 24 : lifted ? 14 : 6,
                                        shadowOffsetY: t.id === dragging ? 8 : 2,
                                   }
                                   const tint = { fill: color, opacity: 0.12, listening: false }
                                   return (
                                        <Group
                                             key={t.id}
                                             name="table"
                                             x={t.at.x}
                                             y={t.at.y}
                                             draggable={canMove}
                                             // Snap to the grid while moving, and stay in the room
                                             dragBoundFunc={(pos) => {
                                                  const floor = placeOnFloor(
                                                       {
                                                            x: (pos.x - view.x) / scale,
                                                            y: (pos.y - view.y) / scale,
                                                       },
                                                       t.shape,
                                                  )
                                                  return {
                                                       x: floor.x * scale + view.x,
                                                       y: floor.y * scale + view.y,
                                                  }
                                             }}
                                             onClick={() => onSelect(t.id)}
                                             onTap={() => onSelect(t.id)}
                                             onDblClick={() => action?.onAction(t.id)}
                                             onDblTap={() => action?.onAction(t.id)}
                                             onDragStart={(e) => {
                                                  e.target.moveToTop()
                                                  setDragging(t.id)
                                                  onSelect(t.id)
                                             }}
                                             onDragEnd={(e) => {
                                                  e.cancelBubble = true
                                                  setDragging(null)
                                                  onMove?.(
                                                       t.id,
                                                       placeOnFloor(e.target.position(), t.shape),
                                                  )
                                             }}
                                             onMouseEnter={(e) => {
                                                  setHovered(t.id)
                                                  cursor(e, canMove ? 'grab' : 'pointer')
                                             }}
                                             onMouseLeave={(e) => {
                                                  setHovered(null)
                                                  cursor(e, 'default')
                                             }}
                                             onMouseDown={(e) => canMove && cursor(e, 'grabbing')}
                                             onMouseUp={(e) => canMove && cursor(e, 'grab')}
                                        >
                                             {chairSpots(t.shape, t.seats).map((c, i) => (
                                                  <Rect
                                                       key={i}
                                                       x={c.x}
                                                       y={c.y}
                                                       width={CHAIR.width}
                                                       height={CHAIR.height}
                                                       offsetX={CHAIR.width / 2}
                                                       offsetY={CHAIR.height / 2}
                                                       rotation={c.rotation}
                                                       cornerRadius={CHAIR.height / 2}
                                                       fill={COLORS.line}
                                                       stroke={COLORS['ink-3']}
                                                       strokeWidth={1}
                                                       opacity={0.9}
                                                  />
                                             ))}
                                             {t.shape === 'round' ? (
                                                  <>
                                                       <Circle
                                                            x={w / 2}
                                                            y={h / 2}
                                                            radius={w / 2}
                                                            {...top}
                                                       />
                                                       <Circle
                                                            x={w / 2}
                                                            y={h / 2}
                                                            radius={w / 2 - 3}
                                                            {...tint}
                                                       />
                                                  </>
                                             ) : (
                                                  <>
                                                       <Rect
                                                            width={w}
                                                            height={h}
                                                            cornerRadius={16}
                                                            {...top}
                                                       />
                                                       <Rect
                                                            x={3}
                                                            y={3}
                                                            width={w - 6}
                                                            height={h - 6}
                                                            cornerRadius={13}
                                                            {...tint}
                                                       />
                                                  </>
                                             )}
                                             <Text
                                                  text={t.label}
                                                  width={w}
                                                  y={h / 2 - 22}
                                                  align="center"
                                                  fontFamily={font}
                                                  fontSize={24}
                                                  fontStyle="bold"
                                                  fill={COLORS.ink}
                                                  listening={false}
                                             />
                                             <Text
                                                  text={captionOf(t)}
                                                  width={w}
                                                  y={h / 2 + 8}
                                                  align="center"
                                                  fontFamily={font}
                                                  fontSize={14}
                                                  fill={COLORS['ink-2']}
                                                  listening={false}
                                             />
                                        </Group>
                                   )
                              })}
                         </Layer>
                    </Stage>
               )}

               {/* The chosen table's action button (Edit, New order…), just above it */}
               {chosen && chosenSize && action && dragging === null && (
                    <button
                         type="button"
                         onClick={() => action.onAction(chosen.id)}
                         className="absolute z-10 inline-flex h-8 -translate-x-1/2 -translate-y-full items-center gap-1.5 rounded-full bg-ink px-3 text-xs font-semibold whitespace-nowrap text-white shadow-popover hover:bg-brand-700"
                         style={{
                              left: (chosen.at.x + chosenSize.width / 2) * scale + view.x,
                              top: (chosen.at.y - CHAIR.gap - CHAIR.height - 6) * scale + view.y,
                         }}
                    >
                         {ActionIcon && <ActionIcon aria-hidden className="size-3.5" />}
                         {action.label(chosen)}
                    </button>
               )}

               {/* Zoom — top corner (the assistant's button sits at the bottom of the screen) */}
               <div className="absolute top-3 right-3 z-10 flex overflow-hidden rounded-xl border border-line bg-white shadow-sm">
                    {[
                         {
                              label: labels.zoomOut,
                              icon: Minus,
                              onClick: () => zoomAt(view.zoom / ZOOM.step),
                              disabled: view.zoom <= ZOOM.min,
                         },
                         {
                              label: labels.zoomIn,
                              icon: Plus,
                              onClick: () => zoomAt(view.zoom * ZOOM.step),
                              disabled: view.zoom >= ZOOM.max,
                         },
                         {
                              label: labels.fit,
                              icon: Maximize2,
                              onClick: () => setView(FIT),
                              disabled: view.zoom === 1,
                         },
                    ].map(({ label: name, icon: Icon, onClick, disabled }) => (
                         <button
                              key={name}
                              type="button"
                              aria-label={name}
                              title={name}
                              onClick={onClick}
                              disabled={disabled}
                              className={cn(
                                   'flex size-9 items-center justify-center text-ink-2 hover:bg-paper hover:text-ink disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent',
                                   'border-l border-line first:border-l-0',
                              )}
                         >
                              <Icon aria-hidden className="size-4" />
                         </button>
                    ))}
               </div>
          </div>
     )
}
