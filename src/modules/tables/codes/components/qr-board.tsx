'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'

import { useTranslations } from '@/i18n/client'
import { Select } from '@/shared/components/form'
import { toast } from '@/shared/components/toast'
import { interpolate, plural } from '@/shared/i18n/format'
import { cn } from '@/shared/lib/utils'

import { QrCode } from '../../components/qr-code'
import type { FloorTable, FloorZone, MenuOption } from '../../types'
import { assignMenu } from '../actions'

/** '' in a dropdown = Auto (no menu of its own) */
const AUTO = ''
const toValue = (menu: number | null) => (menu === null ? AUTO : String(menu))

/**
 * QR codes tab: every table's QR code with the menu it opens underneath. Change one card's menu,
 * or tick cards (or a whole zone) and "Assign menu" to all of them. The codes never change —
 * only the menu saved on the table — so printed codes keep working.
 */
export function QrBoard({
     tables,
     zones,
     menus,
     menusHref,
}: {
     tables: FloorTable[]
     zones: FloorZone[]
     menus: MenuOption[]
     /** Menus page (sidebar → Menus), for "Create menus" */
     menusHref: string
}) {
     const { m, locale } = useTranslations('tables')
     const copy = m.codes
     // Menus changed in this visit (shown before the server confirms)
     const [changed, setChanged] = useState<Record<number, number | null>>({})
     const [selected, setSelected] = useState<number[]>([])
     const [bulkMenu, setBulkMenu] = useState(toValue(menus[0]?.id ?? null))
     const [pending, startTransition] = useTransition()

     const menuOf = (t: FloorTable) => (t.id in changed ? (changed[t.id] ?? null) : t.menu)
     const isSelected = (id: number) => selected.includes(id)
     const toggle = (id: number) =>
          setSelected((all) => (all.includes(id) ? all.filter((x) => x !== id) : [...all, id]))
     const selectAll = (ids: number[]) =>
          setSelected((all) => (ids.every((id) => all.includes(id)) ? [] : ids))

     /** `bulk`: from the toolbar (ticked cards) — says how many tables changed, then unticks them */
     const assign = (ids: number[], value: string, bulk = false) => {
          const menu = value === AUTO ? null : Number(value)
          const before = changed
          setChanged((all) => ({ ...all, ...Object.fromEntries(ids.map((id) => [id, menu])) }))
          startTransition(async () => {
               const result = await assignMenu({ tableIds: ids, menu: value })
               if (!result.ok) {
                    setChanged(before)
                    toast.error(m.errors[result.error])
                    return
               }
               toast.success(bulk ? plural(locale, result.count, copy.savedMany) : copy.saved)
               if (bulk) setSelected([])
          })
     }

     const menuSelect = (props: {
          value: string
          onChange: (value: string) => void
          label: string
          /** Full width inside a card (else the toolbar's compact size) */
          block?: boolean
     }) => (
          <Select
               compact={!props.block}
               aria-label={props.label}
               value={props.value}
               disabled={pending}
               onChange={(e) => props.onChange(e.target.value)}
               className={props.block ? 'h-10 rounded-xl pl-3 text-sm' : undefined}
          >
               <option value={AUTO}>{copy.auto}</option>
               {menus.map((menu) => (
                    <option key={menu.id} value={menu.id}>
                         {menu.name}
                    </option>
               ))}
          </Select>
     )

     const allIds = tables.map((t) => t.id)

     return (
          <section aria-labelledby="qr-board-title">
               <h2 id="qr-board-title" className="text-base font-semibold text-ink">
                    {copy.title}
               </h2>
               <p className="mt-1 text-sm text-ink-3">{copy.hint}</p>

               {menus.length === 0 ? (
                    <p className="mt-3 rounded-xl bg-paper px-4 py-3 text-sm text-ink-2">
                         {copy.noMenus}{' '}
                         <Link
                              href={menusHref}
                              className="font-semibold text-brand-700 underline-offset-2 hover:underline"
                         >
                              {copy.addMenus}
                         </Link>
                    </p>
               ) : (
                    // Select tables, then give them all one menu
                    <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-white p-3">
                         <label className="flex h-10 cursor-pointer items-center gap-2 rounded-xl px-2 text-sm font-medium text-ink hover:bg-paper">
                              <input
                                   type="checkbox"
                                   checked={
                                        selected.length > 0 && selected.length === allIds.length
                                   }
                                   onChange={() => selectAll(allIds)}
                                   className="size-4 cursor-pointer accent-brand-700"
                              />
                              {copy.selectAll}
                         </label>
                         {zones.length > 1 &&
                              zones.map((z) => (
                                   <button
                                        key={z.name}
                                        type="button"
                                        onClick={() =>
                                             selectAll(
                                                  tables
                                                       .filter((t) => t.zone === z.name)
                                                       .map((t) => t.id),
                                             )
                                        }
                                        className="h-10 rounded-xl border border-line px-3 text-sm text-ink-2 hover:bg-paper"
                                   >
                                        {interpolate(copy.zone, { zone: z.name })}
                                   </button>
                              ))}
                         {selected.length > 0 && (
                              <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
                                   <span
                                        aria-live="polite"
                                        className="text-sm font-semibold text-brand-700"
                                   >
                                        {plural(locale, selected.length, copy.selected)}
                                   </span>
                                   {menuSelect({
                                        value: bulkMenu,
                                        onChange: setBulkMenu,
                                        label: copy.assignTo,
                                   })}
                                   <button
                                        type="button"
                                        disabled={pending}
                                        onClick={() => assign(selected, bulkMenu, true)}
                                        className="h-10 rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-60"
                                   >
                                        {copy.assign}
                                   </button>
                                   <button
                                        type="button"
                                        onClick={() => setSelected([])}
                                        className="h-10 rounded-xl px-3 text-sm text-ink-2 hover:bg-paper"
                                   >
                                        {copy.clear}
                                   </button>
                              </div>
                         )}
                    </div>
               )}

               <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                    {tables.map((t) => (
                         <li
                              key={t.id}
                              aria-label={t.label}
                              className={cn(
                                   'relative rounded-2xl border bg-white p-3 transition-colors',
                                   isSelected(t.id)
                                        ? 'border-brand-500 ring-2 ring-brand-100'
                                        : 'border-line',
                              )}
                         >
                              {menus.length > 0 && (
                                   <input
                                        type="checkbox"
                                        aria-label={interpolate(copy.select, { label: t.label })}
                                        checked={isSelected(t.id)}
                                        onChange={() => toggle(t.id)}
                                        className="absolute top-3 left-3 size-4 cursor-pointer accent-brand-700"
                                   />
                              )}
                              <QrCode value={t.qrUrl} label={t.label} className="mx-auto w-28" />
                              <p className="tabular mt-2 text-center text-sm font-semibold text-ink">
                                   {t.label}
                                   <span className="ml-1.5 font-normal text-ink-3">{t.zone}</span>
                              </p>
                              {menus.length > 0 && (
                                   <div className="mt-2">
                                        {menuSelect({
                                             value: toValue(menuOf(t)),
                                             onChange: (value) => assign([t.id], value),
                                             label: `${copy.menu} · ${t.label}`,
                                             block: true,
                                        })}
                                   </div>
                              )}
                         </li>
                    ))}
               </ul>
          </section>
     )
}
