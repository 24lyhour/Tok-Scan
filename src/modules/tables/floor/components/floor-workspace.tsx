'use client'

import { Printer } from 'lucide-react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useMemo, useState, useTransition } from 'react'

import { useTranslations } from '@/i18n/client'
import { toast } from '@/shared/components/toast'
import { TableTabs } from '@/shared/components/tok-scan-table'
import { Legend } from '@/shared/components/ui/legend'
import { interpolate, localizeDigits, plural } from '@/shared/i18n/format'
import { cn } from '@/shared/lib/utils'

import { TABLE_STATUS_STYLES, TABLE_STATUSES } from '../../status'
import type { FloorTable, FloorZone, MenuOption } from '../../types'
import { moveTable } from '../actions'
import { layoutTables, type Point } from '../geometry'
import { TableFormModal } from './table-form'

// Konva draws on a <canvas>: browser only, and its code loads only on this page
const FloorCanvas = dynamic(() => import('./floor-canvas'), {
     ssr: false,
     loading: () => <div className="aspect-[3/2] w-full animate-pulse rounded-2xl bg-paper" />,
})

/**
 * /tables — the floor plan of one zone (guide p.15): zone tabs, the plan, a status legend, and the
 * same tables as buttons (keyboard and screen readers can't use a canvas). Moves are saved at
 * once and shown straight away; a failed save puts the table back.
 */
export function FloorWorkspace({
     zones,
     zone,
     tables,
     menus,
     canEdit,
     base,
     printHref,
}: {
     zones: FloorZone[]
     zone: string
     tables: FloorTable[]
     /** The restaurant's menus, for the table drawer's "Menu" */
     menus: MenuOption[]
     canEdit: boolean
     /** This page's URL (zone tabs add ?zone=) */
     base: string
     /** The QR print sheet — null until the menu is ready (go-live checklist) */
     printHref: string | null
}) {
     const { m, locale } = useTranslations('tables')
     const copy = m.floor
     // Spots moved in this visit (shown before the server confirms)
     const [moved, setMoved] = useState<Record<number, Point>>({})
     const [selected, setSelected] = useState<number | null>(null)
     const [editing, setEditing] = useState<FloorTable | null>(null)
     const [, startTransition] = useTransition()

     const placed = useMemo(
          () => layoutTables(tables.map((t) => ({ ...t, position: moved[t.id] ?? t.position }))),
          [tables, moved],
     )
     const seatsText = (n: number) => plural(locale, n, copy.seats)
     const edit = (id: number) => setEditing(tables.find((t) => t.id === id) ?? null)

     const move = (id: number, to: Point) => {
          const before = moved[id]
          setMoved((all) => ({ ...all, [id]: to }))
          startTransition(async () => {
               const result = await moveTable({ id, ...to })
               if (result.ok) return
               toast.error(copy.moveFailed)
               setMoved((all) => {
                    const { [id]: _, ...rest } = all
                    return before ? { ...rest, [id]: before } : rest
               })
          })
     }

     return (
          <div>
               {zones.length > 0 && (
                    <TableTabs
                         label={copy.zones}
                         active={zone}
                         tabs={zones.map((z) => ({
                              id: z.name,
                              label: z.name,
                              count: localizeDigits(z.tables, locale),
                              href: `${base}?zone=${encodeURIComponent(z.name)}`,
                         }))}
                    />
               )}

               <div className="p-4 sm:p-5">
                    {tables.length === 0 ? (
                         <p className="rounded-2xl bg-paper px-4 py-10 text-center text-sm text-ink-3">
                              {copy.empty}
                         </p>
                    ) : (
                         <FloorCanvas
                              tables={placed}
                              selected={selected}
                              canEdit={canEdit}
                              label={interpolate(copy.canvasLabel, { zone })}
                              seatsText={seatsText}
                              onSelect={setSelected}
                              onEdit={edit}
                              onMove={move}
                         />
                    )}

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                         <Legend
                              items={TABLE_STATUSES.map((s) => ({
                                   label: m.status[s],
                                   swatch: TABLE_STATUS_STYLES[s],
                              }))}
                         />
                         {printHref && (
                              <Link
                                   href={printHref}
                                   className="inline-flex h-9 items-center gap-2 rounded-[0.625rem] border border-line bg-white px-3.5 text-sm font-semibold text-ink hover:bg-paper"
                              >
                                   <Printer aria-hidden className="size-4" />
                                   {copy.printAll}
                              </Link>
                         )}
                    </div>
                    <p className="mt-3 text-xs text-ink-3">
                         {canEdit ? copy.hint : copy.hintReadOnly}
                    </p>

                    {/* The same tables as buttons: keyboard, screen readers, and quick edits on a phone */}
                    {tables.length > 0 && (
                         <ul
                              aria-label={interpolate(copy.listLabel, { zone })}
                              className="mt-4 flex flex-wrap gap-2"
                         >
                              {tables.map((t) => (
                                   <li key={t.id}>
                                        <button
                                             type="button"
                                             disabled={!canEdit}
                                             onClick={() => {
                                                  setSelected(t.id)
                                                  edit(t.id)
                                             }}
                                             className={cn(
                                                  'tabular inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold transition-colors disabled:cursor-default',
                                                  t.id === selected
                                                       ? 'border-brand-500 bg-brand-50 text-brand-700'
                                                       : 'border-line bg-white text-ink enabled:hover:bg-paper',
                                             )}
                                        >
                                             {t.label}
                                             <span className="font-normal text-ink-3">
                                                  {seatsText(t.seats)}
                                             </span>
                                        </button>
                                   </li>
                              ))}
                         </ul>
                    )}
               </div>

               {editing && (
                    <TableFormModal
                         key={editing.id}
                         table={editing}
                         menus={menus}
                         isOpen
                         onOpenChange={(open) => !open && setEditing(null)}
                    />
               )}
          </div>
     )
}
