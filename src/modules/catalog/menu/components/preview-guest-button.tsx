'use client'

import { ExternalLink, Eye } from 'lucide-react'
import { useState } from 'react'

import { useTranslations } from '@/i18n/client'
import { QrCode } from '@/modules/tables/rules'
import { ModalBody, TokScanModal } from '@/shared/components/tok-scan-modal'
import { ChoiceChips, inputClass } from '@/shared/components/form'
import { cn } from '@/shared/lib/utils'

/** A table of this branch and its real guest page (the table's QR link) */
export type PreviewTable = { id: number; label: string; url: string }

type Mode = 'preview' | 'live'

/** The guest page in preview mode: the same page, Send off */
function previewUrl(url: string) {
     const u = new URL(url)
     u.searchParams.set('preview', '1')
     return u.toString()
}

const secondary =
     'inline-flex h-10 items-center gap-1.5 rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink hover:bg-paper'

/**
 * Menu → Preview as guest (decided 2026-12-07): the REAL guest page of one of this branch's
 * tables — the same menu, prices, sold-out dishes and design guests get after scanning — opened
 * here or scanned with a phone. "Look only" (default) turns Send off; "Real order" is the page
 * exactly as a customer uses it — orders reach the kitchen (a test order: void it afterwards).
 */
export function PreviewGuestButton({ tables }: { tables: PreviewTable[] }) {
     const copy = useTranslations('catalog').m.preview
     const [open, setOpen] = useState(false)
     const [tableId, setTableId] = useState(tables[0]?.id ?? 0)
     const [mode, setMode] = useState<Mode>('preview')
     const table = tables.find((t) => t.id === tableId) ?? tables[0]
     const href = table ? (mode === 'preview' ? previewUrl(table.url) : table.url) : ''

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

                                   <ChoiceChips
                                        id="preview-mode"
                                        name="previewMode"
                                        label={copy.mode}
                                        size="sm"
                                        value={mode}
                                        onChange={setMode}
                                        options={[
                                             { value: 'preview', label: copy.modes.preview },
                                             { value: 'live', label: copy.modes.live },
                                        ]}
                                   />

                                   <a
                                        href={href}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800"
                                   >
                                        <ExternalLink aria-hidden className="size-4" />
                                        {copy.open}
                                   </a>

                                   <div className="flex items-center gap-4 rounded-2xl border border-line p-4">
                                        <QrCode
                                             value={href}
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

                                   <p
                                        className={cn(
                                             'rounded-xl p-3 text-xs',
                                             mode === 'preview'
                                                  ? 'bg-saffron-50 text-ink-2'
                                                  : 'bg-error/10 text-error',
                                        )}
                                   >
                                        {mode === 'preview' ? copy.note : copy.liveNote}
                                   </p>
                              </div>
                         )}
                    </ModalBody>
               </TokScanModal>
          </>
     )
}
