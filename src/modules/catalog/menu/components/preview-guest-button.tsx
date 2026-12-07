'use client'

import { ExternalLink, Eye } from 'lucide-react'
import { useState } from 'react'

import { useTranslations } from '@/i18n/client'
import { QrCode } from '@/modules/tables/rules'
import { ModalBody, TokScanModal } from '@/shared/components/tok-scan-modal'
import { inputClass } from '@/shared/components/form'
import { cn } from '@/shared/lib/utils'

/** A table of this branch and its guest page in preview mode */
export type PreviewTable = { id: number; label: string; url: string }

const secondary =
     'inline-flex h-10 items-center gap-1.5 rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink hover:bg-paper'

/**
 * Menu → Preview as guest (decided 2026-12-07): the REAL guest page of one of this branch's
 * tables — the same menu, prices, sold-out dishes and design guests get after scanning — opened
 * here or scanned with a phone. Ordering is off in the preview (nothing reaches the kitchen).
 */
export function PreviewGuestButton({ tables }: { tables: PreviewTable[] }) {
     const copy = useTranslations('catalog').m.preview
     const [open, setOpen] = useState(false)
     const [tableId, setTableId] = useState(tables[0]?.id ?? 0)
     const table = tables.find((t) => t.id === tableId) ?? tables[0]

     return (
          <>
               <button type="button" onClick={() => setOpen(true)} className={secondary}>
                    <Eye aria-hidden className="size-4 text-brand-700" />
                    {copy.button}
               </button>
               <TokScanModal
                    isOpen={open}
                    onOpenChange={setOpen}
                    title={copy.title}
                    description={copy.intro}
                    size="md"
               >
                    <ModalBody>
                         {!table ? (
                              <p className="text-sm text-ink-2">{copy.noTables}</p>
                         ) : (
                              <div className="space-y-5">
                                   <label className="block space-y-1 text-sm font-medium text-ink">
                                        <span>{copy.table}</span>
                                        <select
                                             value={table.id}
                                             onChange={(e) => setTableId(Number(e.target.value))}
                                             className={cn(inputClass, 'h-10')}
                                        >
                                             {tables.map((t) => (
                                                  <option key={t.id} value={t.id}>
                                                       {t.label}
                                                  </option>
                                             ))}
                                        </select>
                                   </label>

                                   <a
                                        href={table.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800"
                                   >
                                        <ExternalLink aria-hidden className="size-4" />
                                        {copy.open}
                                   </a>

                                   <div className="flex items-center gap-4 rounded-2xl border border-line p-4">
                                        <QrCode
                                             value={table.url}
                                             label={copy.scan}
                                             className="size-28 shrink-0"
                                        />
                                        <div className="space-y-1">
                                             <p className="text-sm font-semibold text-ink">
                                                  {copy.scan}
                                             </p>
                                             <p className="text-xs text-ink-2">{copy.scanHint}</p>
                                        </div>
                                   </div>

                                   <p className="rounded-xl bg-saffron-50 p-3 text-xs text-ink-2">
                                        {copy.note}
                                   </p>
                              </div>
                         )}
                    </ModalBody>
               </TokScanModal>
          </>
     )
}
