'use client'

import type { KonvaEventObject } from 'konva/lib/Node'
import { useEffect, useRef, useState } from 'react'
import { Circle, Group, Layer, Line, Rect, Stage, Text } from 'react-konva'

import { COLORS } from '@/shared/config/colors'

import { FLOOR } from '../../collections/tables/constants'
import { tableStatusColor } from '../../status'
import type { FloorTable } from '../../types'
import { placeOnFloor, type Point, TILE_SIZE } from '../geometry'

export type PlacedTable = FloorTable & { at: Point }

/** A light guide line every 2 grid steps */
const GUIDE = FLOOR.grid * 2

/**
 * The floor plan itself — a Konva canvas (loaded in the browser only). Draws the room in floor
 * units (1200 × 800) scaled to the box's width. Owner / admin can drag tables; a drop snaps to the
 * grid and stays inside the room. Click selects, double-click (double-tap) edits.
 */
export default function FloorCanvas({
     tables,
     selected,
     canEdit,
     label,
     seatsText,
     onSelect,
     onEdit,
     onMove,
}: {
     tables: PlacedTable[]
     selected: number | null
     canEdit: boolean
     /** Accessible name of the canvas */
     label: string
     seatsText: (seats: number) => string
     onSelect: (id: number | null) => void
     onEdit: (id: number) => void
     onMove: (id: number, to: Point) => void
}) {
     const box = useRef<HTMLDivElement>(null)
     const [width, setWidth] = useState(0)
     const [font, setFont] = useState('sans-serif')

     // Fit the room to the box, and follow the box when the window is resized
     useEffect(() => {
          const el = box.current
          if (!el) return
          const observer = new ResizeObserver(([entry]) => setWidth(entry?.contentRect.width ?? 0))
          observer.observe(el)
          // The canvas draws its own text: use the page's font (Khmer / Chinese included)
          setFont(getComputedStyle(el).fontFamily || 'sans-serif')
          return () => observer.disconnect()
     }, [])

     const scale = width / FLOOR.width
     const cursor = (e: KonvaEventObject<MouseEvent>, value: string) => {
          const stage = e.target.getStage()
          if (stage) stage.container().style.cursor = value
     }

     return (
          <div
               ref={box}
               role="img"
               aria-label={label}
               className="relative w-full overflow-hidden rounded-2xl bg-paper"
               style={{ aspectRatio: `${FLOOR.width} / ${FLOOR.height}` }}
          >
               {width > 0 && (
                    <Stage
                         width={width}
                         height={FLOOR.height * scale}
                         scaleX={scale}
                         scaleY={scale}
                         // Click on the empty floor clears the selection
                         onMouseDown={(e) => e.target === e.target.getStage() && onSelect(null)}
                         onTouchStart={(e) => e.target === e.target.getStage() && onSelect(null)}
                    >
                         <Layer listening={false}>
                              {Array.from({ length: FLOOR.width / GUIDE - 1 }, (_, i) => (
                                   <Line
                                        key={`v${i}`}
                                        points={[(i + 1) * GUIDE, 0, (i + 1) * GUIDE, FLOOR.height]}
                                        stroke={COLORS.line}
                                        strokeWidth={1}
                                   />
                              ))}
                              {Array.from({ length: FLOOR.height / GUIDE - 1 }, (_, i) => (
                                   <Line
                                        key={`h${i}`}
                                        points={[0, (i + 1) * GUIDE, FLOOR.width, (i + 1) * GUIDE]}
                                        stroke={COLORS.line}
                                        strokeWidth={1}
                                   />
                              ))}
                         </Layer>
                         <Layer>
                              {tables.map((t) => {
                                   const { width: w, height: h } = TILE_SIZE[t.shape]
                                   const color = tableStatusColor(t.status)
                                   const isSelected = t.id === selected
                                   const outline = {
                                        stroke: isSelected ? COLORS['brand-500'] : color,
                                        strokeWidth: isSelected ? 4 : 2,
                                        shadowColor: COLORS.ink,
                                        shadowOpacity: isSelected ? 0.18 : 0.06,
                                        shadowBlur: isSelected ? 16 : 6,
                                        shadowOffsetY: 2,
                                   }
                                   return (
                                        <Group
                                             key={t.id}
                                             x={t.at.x}
                                             y={t.at.y}
                                             draggable={canEdit}
                                             onClick={() => onSelect(t.id)}
                                             onTap={() => onSelect(t.id)}
                                             onDblClick={() => canEdit && onEdit(t.id)}
                                             onDblTap={() => canEdit && onEdit(t.id)}
                                             onDragStart={() => onSelect(t.id)}
                                             onDragEnd={(e) => {
                                                  const to = placeOnFloor(
                                                       e.target.position(),
                                                       t.shape,
                                                  )
                                                  e.target.position(to)
                                                  onMove(t.id, to)
                                             }}
                                             onMouseEnter={(e) =>
                                                  cursor(e, canEdit ? 'grab' : 'pointer')
                                             }
                                             onMouseLeave={(e) => cursor(e, 'default')}
                                        >
                                             {t.shape === 'round' ? (
                                                  <>
                                                       <Circle
                                                            x={w / 2}
                                                            y={h / 2}
                                                            radius={w / 2}
                                                            fill="white"
                                                            {...outline}
                                                       />
                                                       <Circle
                                                            x={w / 2}
                                                            y={h / 2}
                                                            radius={w / 2 - 2}
                                                            fill={color}
                                                            opacity={0.1}
                                                       />
                                                  </>
                                             ) : (
                                                  <>
                                                       <Rect
                                                            width={w}
                                                            height={h}
                                                            cornerRadius={14}
                                                            fill="white"
                                                            {...outline}
                                                       />
                                                       <Rect
                                                            x={2}
                                                            y={2}
                                                            width={w - 4}
                                                            height={h - 4}
                                                            cornerRadius={12}
                                                            fill={color}
                                                            opacity={0.1}
                                                       />
                                                  </>
                                             )}
                                             <Text
                                                  text={t.label}
                                                  width={w}
                                                  y={h / 2 - 20}
                                                  align="center"
                                                  fontFamily={font}
                                                  fontSize={20}
                                                  fontStyle="bold"
                                                  fill={COLORS.ink}
                                             />
                                             <Text
                                                  text={seatsText(t.seats)}
                                                  width={w}
                                                  y={h / 2 + 6}
                                                  align="center"
                                                  fontFamily={font}
                                                  fontSize={13}
                                                  fill={COLORS['ink-2']}
                                             />
                                        </Group>
                                   )
                              })}
                         </Layer>
                    </Stage>
               )}
          </div>
     )
}
