'use client'

import type { Context } from 'konva/lib/Context'
import type { KonvaEventObject } from 'konva/lib/Node'
import type { Shape as KonvaShape } from 'konva/lib/Shape'
import { Maximize2, Minus, Plus, RotateCw } from 'lucide-react'
import { type KeyboardEvent, useEffect, useRef, useState } from 'react'
import Konva from 'konva'
import {
     Circle,
     Ellipse,
     Group,
     Label,
     Layer,
     Line,
     Rect,
     Shape,
     Stage,
     Tag,
     Text,
} from 'react-konva'

import { COLORS } from '@/shared/config/colors'
import { cn } from '@/shared/lib/utils'

import {
     BENCH,
     CHAIR,
     FLOOR,
     footprint,
     placeOnFloor,
     type Placement,
     type Point,
     type SeatMark,
     seatMarks,
     STOOL,
     TILE_SIZE,
     turn,
} from './geometry'
import type { SeatLayerAction, SeatLayerItem, SeatLayerMode, SeatMarker } from './types'

export type PlacedItem = SeatLayerItem & { at: Point }

/** Floor dots every 2 grid steps */
const DOT_STEP = FLOOR.grid * 2
/** Zoom: 1 = the whole room fits the box; `fit` = the most the automatic fit zooms in */
const ZOOM = { min: 1, max: 3, fit: 2, step: 1.25 } as const
/** Room above an item for its seats (the action buttons sit above that) */
const SEAT_ROOM = CHAIR.gap + BENCH.thickness
/** Room a marker needs above an item (the plan leaves this much above the top row) */
const MARKER_ROOM = SEAT_ROOM + 60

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

/** A ring around an item that slowly pulses (a new order). Still for reduced-motion users. */
function PulseRing({ width, height, color }: { width: number; height: number; color: string }) {
     const ref = useRef<Konva.Rect>(null)
     useEffect(() => {
          const node = ref.current
          if (!node || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
          const animation = new Konva.Animation((frame) => {
               const t = ((frame?.time ?? 0) % 1600) / 1600
               node.opacity(0.7 * (1 - t))
               node.scale({ x: 1 + 0.18 * t, y: 1 + 0.18 * t })
          }, node.getLayer())
          animation.start()
          return () => {
               animation.stop()
          }
     }, [])
     const w = width + 20
     const h = height + 20
     return (
          <Rect
               ref={ref}
               x={width / 2}
               y={height / 2}
               offsetX={w / 2}
               offsetY={h / 2}
               width={w}
               height={h}
               cornerRadius={22}
               stroke={color}
               strokeWidth={3}
               opacity={0.5}
               listening={false}
          />
     )
}

/** The flag above an item with a glowing line down to it ("T07 · New · 2 min") */
function Marker({ marker, width, font }: { marker: SeatMarker; width: number; font: string }) {
     const tip = -SEAT_ROOM - 10
     return (
          <>
               <Line
                    points={[width / 2, tip, width / 2, -4]}
                    stroke={marker.color}
                    strokeWidth={3}
                    lineCap="round"
                    opacity={0.75}
                    shadowColor={marker.color}
                    shadowBlur={12}
                    shadowOpacity={0.9}
                    listening={false}
               />
               <Label x={width / 2} y={tip}>
                    <Tag
                         fill={marker.color}
                         cornerRadius={14}
                         pointerDirection="down"
                         pointerWidth={14}
                         pointerHeight={9}
                         shadowColor={COLORS.ink}
                         shadowBlur={10}
                         shadowOpacity={0.25}
                         shadowOffsetY={3}
                    />
                    <Text
                         text={marker.text}
                         fontFamily={font}
                         fontSize={16}
                         fontStyle="bold"
                         padding={9}
                         fill={marker.textColor ?? 'white'}
                    />
               </Label>
          </>
     )
}

/** Chairs, stools and sofa benches share one look */
const SEAT_STYLE = { fill: COLORS.line, stroke: COLORS['ink-3'], strokeWidth: 1, opacity: 0.9 }

function Seat({ mark }: { mark: SeatMark }) {
     if (mark.kind === 'stool') {
          return <Circle x={mark.x} y={mark.y} radius={STOOL.radius} {...SEAT_STYLE} />
     }
     const size =
          mark.kind === 'bench'
               ? { width: mark.length, height: BENCH.thickness }
               : { width: CHAIR.width, height: CHAIR.height }
     return (
          <Rect
               x={mark.x}
               y={mark.y}
               {...size}
               offsetX={size.width / 2}
               offsetY={size.height / 2}
               rotation={mark.rotation}
               cornerRadius={mark.kind === 'bench' ? 10 : CHAIR.height / 2}
               {...SEAT_STYLE}
          />
     )
}

/**
 * The drawing behind <SeatLayer> — a Konva canvas (browser only) in floor units (1200 × 800),
 * scaled to the box. Use <SeatLayer>, not this. Items have their seats and their colour, and can
 * face four ways (the text stays upright).
 *
 * Every mode: click chooses an item, Esc lets go, zoom with the buttons or Ctrl/⌘ + scroll (pinch
 * on a trackpad), and drag the floor to look around when zoomed in. The chosen item's `action`
 * button sits above it (also Enter, and double-click).
 *   edit — drag an item (snaps to the grid as it moves, stays in the room); arrows move the chosen
 *          one (Shift = 5 steps); R or the turn button turns it a quarter
 *   pick / view — arrows choose the next / previous item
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
     fit = 'room',
}: {
     items: PlacedItem[]
     mode: SeatLayerMode
     /** What the plan first shows (and the fit button returns to): the whole room, or the tables */
     fit?: 'room' | 'items'
     selected: number | null
     /** Accessible name of the plan */
     label: string
     labels: { zoomIn: string; zoomOut: string; fit: string; keys: string; turn: string }
     captionOf: (item: SeatLayerItem) => string
     action?: SeatLayerAction
     onSelect: (id: number | null) => void
     onMove?: (id: number, to: Placement) => void
}) {
     const box = useRef<HTMLDivElement>(null)
     const [width, setWidth] = useState(0)
     const [font, setFont] = useState('sans-serif')
     // null = fitted (the whole room, or the tables) — worked out from the box size on every render
     const [zoomed, setView] = useState<View | null>(null)
     const [hovered, setHovered] = useState<number | null>(null)
     const [dragging, setDragging] = useState<number | null>(null)
     const canMove = mode === 'edit' && Boolean(onMove)

     // Fit the room to the box, and follow the box when the window is resized
     useEffect(() => {
          const el = box.current
          if (!el) return
          const observer = new ResizeObserver(([entry]) => {
               setWidth(entry?.contentRect.width ?? 0)
               setView(null)
          })
          observer.observe(el)
          // The canvas draws its own text: use the page's font (Khmer / Chinese included)
          setFont(getComputedStyle(el).fontFamily || 'sans-serif')
          return () => observer.disconnect()
     }, [])

     const base = width / FLOOR.width

     // With markers, the plan may show a strip above the room so top-row markers aren't cut off
     const headroom = items.some((t) => t.marker) ? MARKER_ROOM : 0

     /** fit="items": the area the tables take (floor units), with room for seats and markers */
     const frame = (() => {
          if (fit === 'room' || items.length === 0) return null
          const pad = SEAT_ROOM + 30
          const boxes = items.map((t) => ({ ...t.at, ...footprint(t.shape, t.rotation ?? 0) }))
          const minY = Math.min(...boxes.map((b) => b.y))
          return {
               left: Math.max(0, Math.min(...boxes.map((b) => b.x)) - pad),
               // Above the top row there is always room for markers (even above the room's wall)
               top: Math.max(-headroom, minY - Math.max(pad, headroom + 10)),
               right: Math.min(FLOOR.width, Math.max(...boxes.map((b) => b.x + b.width)) + pad),
               bottom: Math.min(FLOOR.height, Math.max(...boxes.map((b) => b.y + b.height)) + pad),
          }
     })()
     // The box takes the tables' shape (one row of tables: wide and short), never taller than the
     // room's own shape — so the tables come out as big as they can
     const aspect = frame
          ? Math.min(
                 FLOOR.height / FLOOR.width,
                 Math.max(0.4, (frame.bottom - frame.top) / (frame.right - frame.left)),
            )
          : FLOOR.height / FLOOR.width
     const height = width * aspect

     /** Keep the zoomed room covering the box (no empty space past its walls, but the headroom) */
     const clampView = (v: View): View => ({
          zoom: v.zoom,
          x: Math.min(0, Math.max(width - FLOOR.width * base * v.zoom, v.x)),
          y: Math.min(
               headroom * base * v.zoom,
               Math.max(height - FLOOR.height * base * v.zoom, v.y),
          ),
     })
     /** The fitted view: the whole room, or the tables' area filling the box */
     function fitView(): View {
          if (!frame || width === 0) return FIT
          // A few tables would come out huge: the fit stops at ZOOM.fit (zoom further by hand)
          const zoom = Math.min(
               ZOOM.fit,
               Math.max(
                    ZOOM.min,
                    Math.min(
                         FLOOR.width / (frame.right - frame.left),
                         height / ((frame.bottom - frame.top) * base),
                    ),
               ),
          )
          const s = base * zoom
          return clampView({
               zoom,
               x: width / 2 - ((frame.left + frame.right) / 2) * s,
               y: height / 2 - ((frame.top + frame.bottom) / 2) * s,
          })
     }

     const view = zoomed ?? fitView()
     const scale = base * view.zoom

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

     const turnItem = (item: PlacedItem) =>
          onMove?.(item.id, turn(item.at, item.shape, item.rotation ?? 0))

     const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
          const index = items.findIndex((t) => t.id === selected)
          const item = items[index]
          if (e.key === 'Escape') return onSelect(null)
          if (e.key === 'Enter' && item && action) {
               e.preventDefault()
               return action.onAction(item.id)
          }
          if ((e.key === 'r' || e.key === 'R') && item && canMove) {
               e.preventDefault()
               return turnItem(item)
          }
          if (!e.key.startsWith('Arrow') || items.length === 0) return
          e.preventDefault()

          // Edit: arrows move the chosen item one grid step (Shift: 5)
          if (canMove && item && onMove) {
               const step = FLOOR.grid * (e.shiftKey ? 5 : 1)
               const by: Record<string, Point> = {
                    ArrowLeft: { x: -step, y: 0 },
                    ArrowRight: { x: step, y: 0 },
                    ArrowUp: { x: 0, y: -step },
                    ArrowDown: { x: 0, y: step },
               }
               const d = by[e.key] ?? { x: 0, y: 0 }
               const rotation = item.rotation ?? 0
               return onMove(item.id, {
                    ...placeOnFloor(
                         { x: item.at.x + d.x, y: item.at.y + d.y },
                         item.shape,
                         rotation,
                    ),
                    rotation,
               })
          }
          // Otherwise arrows choose the next / previous item (the first one to start)
          const forward = e.key === 'ArrowRight' || e.key === 'ArrowDown'
          const next = index === -1 ? 0 : (index + (forward ? 1 : -1) + items.length) % items.length
          onSelect(items[next]?.id ?? null)
     }

     const chosen = items.find((t) => t.id === selected)
     const chosenBox = chosen ? footprint(chosen.shape, chosen.rotation ?? 0) : null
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
               style={{ aspectRatio: `1 / ${aspect}` }}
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
                         // Click on the empty floor lets go of the item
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
                                   const rotation = t.rotation ?? 0
                                   const { width: w, height: h } = TILE_SIZE[t.shape]
                                   const fp = footprint(t.shape, rotation)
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
                                   // A narrow item (a bar, or a turned long table) shows its label only
                                   const narrow = Math.min(fp.width, fp.height) < 80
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
                                                       rotation,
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
                                                  onMove?.(t.id, {
                                                       ...placeOnFloor(
                                                            e.target.position(),
                                                            t.shape,
                                                            rotation,
                                                       ),
                                                       rotation,
                                                  })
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
                                             {t.marker?.pulse && (
                                                  <PulseRing
                                                       width={fp.width}
                                                       height={fp.height}
                                                       color={t.marker.color}
                                                  />
                                             )}
                                             {/* The item and its seats, turned around the middle of its box */}
                                             <Group
                                                  name="top"
                                                  x={fp.width / 2}
                                                  y={fp.height / 2}
                                                  offsetX={w / 2}
                                                  offsetY={h / 2}
                                                  rotation={rotation}
                                             >
                                                  {seatMarks(t.shape, t.seats).map((mark, i) => (
                                                       <Seat key={i} mark={mark} />
                                                  ))}
                                                  {t.shape === 'round' || t.shape === 'oval' ? (
                                                       <>
                                                            <Ellipse
                                                                 x={w / 2}
                                                                 y={h / 2}
                                                                 radiusX={w / 2}
                                                                 radiusY={h / 2}
                                                                 {...top}
                                                            />
                                                            <Ellipse
                                                                 x={w / 2}
                                                                 y={h / 2}
                                                                 radiusX={w / 2 - 3}
                                                                 radiusY={h / 2 - 3}
                                                                 {...tint}
                                                            />
                                                       </>
                                                  ) : (
                                                       <>
                                                            <Rect
                                                                 width={w}
                                                                 height={h}
                                                                 cornerRadius={
                                                                      t.shape === 'bar' ? 10 : 16
                                                                 }
                                                                 {...top}
                                                            />
                                                            <Rect
                                                                 x={3}
                                                                 y={3}
                                                                 width={w - 6}
                                                                 height={h - 6}
                                                                 cornerRadius={
                                                                      t.shape === 'bar' ? 8 : 13
                                                                 }
                                                                 {...tint}
                                                            />
                                                       </>
                                                  )}
                                             </Group>
                                             {/* Text stays upright, in the middle of the box */}
                                             <Text
                                                  text={t.label}
                                                  width={fp.width}
                                                  y={
                                                       narrow
                                                            ? fp.height / 2 - 9
                                                            : fp.height / 2 - 22
                                                  }
                                                  align="center"
                                                  fontFamily={font}
                                                  fontSize={narrow ? 18 : 24}
                                                  fontStyle="bold"
                                                  fill={COLORS.ink}
                                                  listening={false}
                                             />
                                             {!narrow && (
                                                  <Text
                                                       text={captionOf(t)}
                                                       width={fp.width}
                                                       y={fp.height / 2 + 8}
                                                       align="center"
                                                       fontFamily={font}
                                                       fontSize={14}
                                                       fill={COLORS['ink-2']}
                                                       listening={false}
                                                  />
                                             )}
                                             {t.marker && (
                                                  <Marker
                                                       marker={t.marker}
                                                       width={fp.width}
                                                       font={font}
                                                  />
                                             )}
                                        </Group>
                                   )
                              })}
                         </Layer>
                    </Stage>
               )}

               {/* The chosen item's buttons — its action (Edit, New order…) and Turn — just above it */}
               {chosen && chosenBox && (action || canMove) && dragging === null && (
                    <div
                         className="absolute z-10 flex -translate-x-1/2 -translate-y-full items-center gap-1 rounded-full bg-ink p-1 shadow-popover"
                         style={{
                              left: (chosen.at.x + chosenBox.width / 2) * scale + view.x,
                              top: (chosen.at.y - SEAT_ROOM - 4) * scale + view.y,
                         }}
                    >
                         {action && (
                              <button
                                   type="button"
                                   onClick={() => action.onAction(chosen.id)}
                                   className="inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap text-white hover:bg-brand-700"
                              >
                                   {ActionIcon && <ActionIcon aria-hidden className="size-3.5" />}
                                   {action.label(chosen)}
                              </button>
                         )}
                         {canMove && (
                              <button
                                   type="button"
                                   aria-label={`${labels.turn} ${chosen.label}`}
                                   title={labels.turn}
                                   onClick={() => turnItem(chosen)}
                                   className="inline-flex size-7 items-center justify-center rounded-full text-white hover:bg-brand-700"
                              >
                                   <RotateCw aria-hidden className="size-3.5" />
                              </button>
                         )}
                    </div>
               )}

               {/* Zoom — bottom-left: clear of the markers (top) and the assistant's button (right) */}
               <div className="absolute bottom-3 left-3 z-10 flex overflow-hidden rounded-xl border border-line bg-white shadow-sm">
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
                              onClick: () => setView(null),
                              disabled: zoomed === null,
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
