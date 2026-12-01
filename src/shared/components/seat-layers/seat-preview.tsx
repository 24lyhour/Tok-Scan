import { COLORS } from '@/shared/config/colors'
import { cn } from '@/shared/lib/utils'

import {
     BENCH,
     CHAIR,
     footprint,
     type SeatMark,
     seatMarks,
     type SeatRotation,
     type SeatShape,
     STOOL,
     TILE_SIZE,
} from './geometry'

/** Room around the item for its seats */
const PAD = CHAIR.gap + BENCH.thickness + 8
/** One fixed box for every shape and turn, so the preview never jumps in size */
const SIDE = Math.max(...Object.values(TILE_SIZE).map((s) => Math.max(s.width, s.height))) + PAD * 2

const SEAT = { fill: COLORS.line, stroke: COLORS['ink-3'], strokeWidth: 1 }

function SeatShapeMark({ mark }: { mark: SeatMark }) {
     if (mark.kind === 'stool') {
          return <circle data-seat="stool" cx={mark.x} cy={mark.y} r={STOOL.radius} {...SEAT} />
     }
     const bench = mark.kind === 'bench'
     const w = bench ? mark.length : CHAIR.width
     const h = bench ? BENCH.thickness : CHAIR.height
     return (
          <rect
               data-seat={mark.kind}
               x={-w / 2}
               y={-h / 2}
               width={w}
               height={h}
               rx={bench ? 10 : h / 2}
               transform={`translate(${mark.x} ${mark.y}) rotate(${mark.rotation})`}
               {...SEAT}
          />
     )
}

/**
 * One table drawn on its own — the same drawing as the floor plan (shape, seats, turn), as a
 * light SVG: no canvas library, renders on the server, updates instantly. For forms (the table
 * drawer) and lists.
 *
 *   <SeatPreview shape="long" seats={6} rotation={90} label="T03" caption="6 seats" />
 */
export function SeatPreview({
     shape,
     seats,
     rotation = 0,
     label,
     caption,
     color = COLORS['brand-500'],
     className,
}: {
     shape: SeatShape
     seats: number
     rotation?: SeatRotation
     label: string
     /** Second line, e.g. "6 seats" */
     caption?: string
     /** Outline and tint (default: brand green) */
     color?: string
     className?: string
}) {
     const { width: w, height: h } = TILE_SIZE[shape]
     const box = footprint(shape, rotation)
     const middle = SIDE / 2
     // A narrow item (a bar, or a turned long table) shows its label only
     const narrow = Math.min(box.width, box.height) < 80
     const round = shape === 'round' || shape === 'oval'
     const top = { fill: 'white', stroke: color, strokeWidth: 2.5 }
     const tint = { fill: color, fillOpacity: 0.12 }

     return (
          <svg
               role="img"
               aria-label={[label, caption].filter(Boolean).join(' · ')}
               viewBox={`0 0 ${SIDE} ${SIDE}`}
               className={cn('block h-auto w-full', className)}
          >
               <g
                    data-rotation={rotation}
                    transform={`translate(${middle} ${middle}) rotate(${rotation}) translate(${-w / 2} ${-h / 2})`}
               >
                    {seatMarks(shape, seats).map((mark, i) => (
                         <SeatShapeMark key={i} mark={mark} />
                    ))}
                    {round ? (
                         <>
                              <ellipse cx={w / 2} cy={h / 2} rx={w / 2} ry={h / 2} {...top} />
                              <ellipse
                                   cx={w / 2}
                                   cy={h / 2}
                                   rx={w / 2 - 3}
                                   ry={h / 2 - 3}
                                   {...tint}
                              />
                         </>
                    ) : (
                         <>
                              <rect width={w} height={h} rx={shape === 'bar' ? 10 : 16} {...top} />
                              <rect
                                   x={3}
                                   y={3}
                                   width={w - 6}
                                   height={h - 6}
                                   rx={shape === 'bar' ? 8 : 13}
                                   {...tint}
                              />
                         </>
                    )}
               </g>
               {/* Text stays upright */}
               <text
                    x={middle}
                    y={narrow || !caption ? middle + 6 : middle - 4}
                    textAnchor="middle"
                    fontSize={narrow ? 18 : 24}
                    fontWeight={700}
                    fill={COLORS.ink}
               >
                    {label}
               </text>
               {caption && !narrow && (
                    <text
                         x={middle}
                         y={middle + 18}
                         textAnchor="middle"
                         fontSize={14}
                         fill={COLORS['ink-2']}
                    >
                         {caption}
                    </text>
               )}
          </svg>
     )
}
