'use client'

import { ArrowRightLeft } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { Button } from 'react-aria-components'

import { useTranslations } from '@/i18n/client'
import { ModalBody, ModalFooter, TokScanModal } from '@/shared/components/tok-scan-modal'
import { toast } from '@/shared/components/toast'
import { Note } from '@/shared/components/ui/note'
import { formatMoney, interpolate } from '@/shared/i18n/format'
import { cn } from '@/shared/lib/utils'

import { moveTableAction } from '../../desk/adjust-actions'
import { posHref } from '../href'

type Target = { tableId: number; label: string; join: boolean }

/**
 * "Move table" on a table's bill not paid yet (decided 2026-12-04): pick a free table (the same
 * bill moves there) or a table with guests (it joins their bill), then confirm. The POS opens the
 * bill at its new table.
 */
export function MoveTable({
     sessionId,
     name,
     free,
     seated,
}: {
     sessionId: number
     /** "Table T03" */
     name: string
     free: { tableId: number; label: string }[]
     /** Today's other tables with guests, and their running bill */
     seated: { tableId: number; label: string; total: number }[]
}) {
     const { m } = useTranslations('billing')
     const common = useTranslations('common').m
     const copy = m.pos.move
     const router = useRouter()
     const [picked, setPicked] = useState<Target | null>(null)
     const [pending, startMoving] = useTransition()

     const confirm = (close: () => void) =>
          startMoving(async () => {
               if (!picked) return
               const result = await moveTableAction(sessionId, picked.tableId)
               if (!result.ok) {
                    toast.error(m.errors[result.error])
                    return
               }
               toast.success(
                    interpolate(result.joined ? copy.joined : copy.moved, { label: picked.label }),
               )
               setPicked(null)
               close()
               router.replace(posHref({ visit: result.sessionId }), { scroll: false })
          })

     const choice = (target: Target, sub: string) => {
          const on = picked?.tableId === target.tableId
          return (
               <li key={target.tableId}>
                    <button
                         type="button"
                         aria-pressed={on}
                         onClick={() => setPicked(target)}
                         className={cn(
                              'flex h-14 w-full items-center gap-3 rounded-2xl border pr-3 pl-2 text-left text-sm transition-colors',
                              on
                                   ? 'border-brand-700 bg-brand-50 ring-2 ring-brand-700/15'
                                   : 'border-line bg-white hover:border-brand-700/40 hover:bg-paper',
                              !target.join && !on && 'border-dashed',
                         )}
                    >
                         <span
                              className={cn(
                                   'flex size-10 shrink-0 items-center justify-center rounded-xl text-xs font-bold',
                                   target.join ? 'bg-brand-700 text-white' : 'bg-paper text-ink-2',
                              )}
                         >
                              {target.label}
                         </span>
                         <span className="tabular truncate text-xs text-ink-2">{sub}</span>
                    </button>
               </li>
          )
     }

     return (
          <TokScanModal
               title={interpolate(copy.title, { name })}
               size="md"
               trigger={
                    <Button className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line px-3 text-sm font-semibold text-ink hover:bg-paper">
                         <ArrowRightLeft aria-hidden className="size-4" />
                         {copy.button}
                    </Button>
               }
          >
               {(close) => (
                    <>
                         <ModalBody className="space-y-4">
                              {free.length + seated.length === 0 && (
                                   <p className="text-sm text-ink-2">{copy.none}</p>
                              )}
                              {free.length > 0 && (
                                   <section className="space-y-2">
                                        <h3 className="text-xs font-semibold tracking-wide text-ink-2 uppercase">
                                             {copy.free}
                                        </h3>
                                        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                                             {free.map((t) =>
                                                  choice({ ...t, join: false }, m.pos.free),
                                             )}
                                        </ul>
                                   </section>
                              )}
                              {seated.length > 0 && (
                                   <section className="space-y-2">
                                        <h3 className="text-xs font-semibold tracking-wide text-ink-2 uppercase">
                                             {copy.seated}
                                        </h3>
                                        <p className="text-xs text-ink-2">{copy.seatedHint}</p>
                                        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                                             {seated.map((t) =>
                                                  choice(
                                                       {
                                                            tableId: t.tableId,
                                                            label: t.label,
                                                            join: true,
                                                       },
                                                       formatMoney(t.total, 'USD', {
                                                            cents: true,
                                                       }),
                                                  ),
                                             )}
                                        </ul>
                                   </section>
                              )}
                              {picked?.join && (
                                   <Note>
                                        {interpolate(copy.joinNote, { label: picked.label })}
                                   </Note>
                              )}
                         </ModalBody>
                         <ModalFooter>
                              <button
                                   type="button"
                                   onClick={close}
                                   className="inline-flex h-10 items-center rounded-xl border border-line px-4 text-sm font-semibold text-ink hover:bg-paper"
                              >
                                   {common.actions.cancel}
                              </button>
                              <button
                                   type="button"
                                   disabled={!picked || pending}
                                   onClick={() => confirm(close)}
                                   className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-60"
                              >
                                   <ArrowRightLeft aria-hidden className="size-4" />
                                   {picked
                                        ? interpolate(picked.join ? copy.joinTo : copy.moveTo, {
                                               label: picked.label,
                                          })
                                        : copy.button}
                              </button>
                         </ModalFooter>
                    </>
               )}
          </TokScanModal>
     )
}
