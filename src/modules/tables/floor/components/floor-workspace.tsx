'use client'

import { Pencil, Printer } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useMemo, useRef, useState, useTransition } from 'react'

import { useTranslations } from '@/i18n/client'
import { toast } from '@/shared/components/toast'
import { TableTabs } from '@/shared/components/tok-scan-table'
import { interpolate, localizeDigits, plural } from '@/shared/i18n/format'
import { cn } from '@/shared/lib/utils'

import { type Placement, SeatLayer } from '@/shared/components/seat-layers'

import { toSeatItem } from '../../components/seat-item'
import { TableStatusLegend } from '../../components/table-status-legend'
import type { FloorTable, FloorZone, MenuOption } from '../../types'
import { moveTable } from '../actions'
import { TableFormModal } from './table-form'

/** Wait this long after the last move before saving (arrow presses come in quick bursts) */
const MOVE_SAVE_DELAY = 350

/**
 * /tables — the floor plan of one zone (guide p.15): zone tabs, the plan, a status legend, and the
 * same tables as buttons. Moves show straight away and are saved a moment later (so a few arrow
 * presses make one save); a failed save puts the table back where it was last saved.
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
     const common = useTranslations('common').m
     const copy = m.floor
     // Spots moved in this visit (shown before the server confirms)
     const [moved, setMoved] = useState<Record<number, Placement>>({})
     const [selected, setSelected] = useState<number | null>(null)
     const [editing, setEditing] = useState<FloorTable | null>(null)
     const [, startTransition] = useTransition()

     // The tables where they stand now (moves show before the server confirms)
     const items = useMemo(
          () =>
               tables.map((t) => {
                    const now = moved[t.id]
                    return toSeatItem(
                         now
                              ? { ...t, position: { x: now.x, y: now.y }, rotation: now.rotation }
                              : t,
                    )
               }),
          [tables, moved],
     )
     const seatsText = (n: number) => plural(locale, n, common.seatLayer.seats)
     const edit = (id: number) => setEditing(tables.find((t) => t.id === id) ?? null)

     // Last saved spot per table (to go back to if a save fails), and the waiting saves
     const saved = useRef(new Map<number, Placement | undefined>())
     const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>())
     useEffect(() => {
          const pending = timers.current
          return () => pending.forEach(clearTimeout)
     }, [])

     const move = (id: number, to: Placement) => {
          if (!saved.current.has(id)) saved.current.set(id, moved[id])
          setMoved((all) => ({ ...all, [id]: to }))
          clearTimeout(timers.current.get(id))
          timers.current.set(
               id,
               setTimeout(() => {
                    timers.current.delete(id)
                    startTransition(async () => {
                         const result = await moveTable({ id, ...to })
                         const before = saved.current.get(id)
                         saved.current.delete(id)
                         if (result.ok) return
                         toast.error(copy.moveFailed)
                         setMoved((all) => {
                              const { [id]: _, ...rest } = all
                              return before ? { ...rest, [id]: before } : rest
                         })
                    })
               }, MOVE_SAVE_DELAY),
          )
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
                    <SeatLayer
                         mode={canEdit ? 'edit' : 'view'}
                         items={items}
                         label={interpolate(copy.canvasLabel, { zone })}
                         selected={selected}
                         onSelect={setSelected}
                         onMove={canEdit ? move : undefined}
                         action={
                              canEdit
                                   ? {
                                          label: (t) => `${copy.edit} ${t.label}`,
                                          icon: Pencil,
                                          onAction: edit,
                                     }
                                   : undefined
                         }
                    />

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                         <TableStatusLegend labels={m.status} />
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
