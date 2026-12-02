'use client'

import { Download, FileSpreadsheet } from 'lucide-react'
import { useEffect, useMemo, useState, useTransition } from 'react'

import type { ReportsContent } from '@/i18n/messages'
import { ChoiceChips, Field, inputClass, Select } from '@/shared/components/form'
import { ModalBody, ModalFooter, TokScanModal } from '@/shared/components/tok-scan-modal'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { interpolate, localizeDigits } from '@/shared/i18n/format'
import type { Locale } from '@/shared/i18n/locales'
import { cn } from '@/shared/lib/utils'

import { EXPORT_SHEETS, type ExportSheetId } from '../../logic/export-sheets'
import { summaryQuery, type SummaryFilters, type SummaryScope } from '../../logic/summary-filters'
import { type ExportPreview, previewSalesSummary } from '../actions'
import { SheetTable } from './sheet-table'

/**
 * "Export to Excel": choose business days, branch, shifts and sheets; the preview shows each sheet
 * exactly as the file will have it (built by the same code); then Download .xlsx.
 */
export function ExportDialog({
     initial,
     branchName,
     shiftOptions,
     m,
     locale,
}: {
     initial: SummaryFilters
     branchName: string
     /** Every shift to filter by: token (what's sent) + its name */
     shiftOptions: { token: string; label: string }[]
     m: Pick<ReportsContent, 'export'> & {
          sales: Pick<ReportsContent['sales'], 'from' | 'to' | 'branch' | 'allBranches' | 'sheets'>
     }
     locale: Locale
}) {
     const copy = m.export
     const allShifts = shiftOptions.map((s) => s.token)
     const [open, setOpen] = useState(false)
     const [from, setFrom] = useState(initial.from)
     const [to, setTo] = useState(initial.to)
     const [scope, setScope] = useState<SummaryScope>(initial.scope)
     const [shifts, setShifts] = useState<string[]>(initial.shifts ?? allShifts)
     const [sheets, setSheets] = useState<ExportSheetId[]>([...EXPORT_SHEETS])
     const [tab, setTab] = useState<ExportSheetId>('summary')
     const [preview, setPreview] = useState<ExportPreview | null>(null)
     const [loading, startLoading] = useTransition()

     const problem = !sheets.length ? copy.noSheet : !shifts.length ? copy.noShift : null
     const query = useMemo(
          () =>
               summaryQuery(
                    {
                         from,
                         to,
                         scope,
                         // Every shift chosen = no filter (shifts added later are included too)
                         shifts: shifts.length === allShifts.length ? null : shifts,
                         sheets,
                    },
                    true,
               ),
          [from, to, scope, shifts, sheets, allShifts.length],
     )

     // A fresh preview whenever the choices change (a moment after the last change)
     useEffect(() => {
          if (!open || problem) return
          const timer = setTimeout(
               () => startLoading(async () => setPreview(await previewSalesSummary(query))),
               250,
          )
          return () => clearTimeout(timer)
     }, [open, problem, query])

     const shown = preview?.ok ? preview.sheets : []
     const current = shown.find((s) => s.id === tab) ?? shown[0]

     return (
          <>
               <button
                    type="button"
                    onClick={() => setOpen(true)}
                    className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800"
               >
                    <FileSpreadsheet aria-hidden className="size-4" />
                    {copy.button}
               </button>

               <TokScanModal
                    title={copy.title}
                    description={copy.intro}
                    isOpen={open}
                    onOpenChange={setOpen}
                    width="1100px"
                    height="90vh"
               >
                    <ModalBody className="grid gap-5 pb-4 md:grid-cols-[15rem_minmax(0,1fr)]">
                         <div className="space-y-4">
                              <div className="grid grid-cols-2 gap-3 md:grid-cols-1">
                                   <Field id="export-from" label={m.sales.from}>
                                        <input
                                             id="export-from"
                                             type="date"
                                             value={from}
                                             max={to}
                                             onChange={(e) =>
                                                  e.target.value && setFrom(e.target.value)
                                             }
                                             className={inputClass}
                                        />
                                   </Field>
                                   <Field id="export-to" label={m.sales.to}>
                                        <input
                                             id="export-to"
                                             type="date"
                                             value={to}
                                             min={from}
                                             onChange={(e) =>
                                                  e.target.value && setTo(e.target.value)
                                             }
                                             className={inputClass}
                                        />
                                   </Field>
                              </div>
                              <Field id="export-scope" label={m.sales.branch}>
                                   <Select
                                        id="export-scope"
                                        value={scope}
                                        onChange={(e) => setScope(e.target.value as SummaryScope)}
                                        className={inputClass}
                                   >
                                        <option value="outlet">{branchName}</option>
                                        <option value="all">{m.sales.allBranches}</option>
                                   </Select>
                              </Field>
                              {/* The chips' own aria-label names the group; this is the visible heading */}
                              <p aria-hidden className="-mb-2 text-sm font-medium text-ink">
                                   {copy.shifts}
                              </p>
                              <ChoiceChips
                                   id="export-shifts"
                                   name="shift"
                                   label={copy.shifts}
                                   multiple
                                   options={shiftOptions.map((s) => ({
                                        value: s.token,
                                        label: s.label,
                                   }))}
                                   value={shifts}
                                   onChange={setShifts}
                              />
                              <p aria-hidden className="-mb-2 text-sm font-medium text-ink">
                                   {copy.sheets}
                              </p>
                              <ChoiceChips
                                   id="export-sheets"
                                   name="sheet"
                                   label={copy.sheets}
                                   multiple
                                   options={EXPORT_SHEETS.map((id) => ({
                                        value: id,
                                        label: m.sales.sheets[id],
                                   }))}
                                   value={sheets}
                                   onChange={setSheets}
                              />
                         </div>

                         <section
                              aria-label={copy.preview}
                              aria-busy={loading}
                              className="min-w-0 space-y-3"
                         >
                              <h3 className="text-sm font-semibold text-ink">{copy.preview}</h3>
                              {problem ? (
                                   <p role="alert" className="text-sm text-error">
                                        {problem}
                                   </p>
                              ) : preview && !preview.ok ? (
                                   <p role="alert" className="text-sm text-error">
                                        {copy.failed}
                                   </p>
                              ) : !current ? (
                                   <p className="text-sm text-ink-3">{copy.loading}</p>
                              ) : (
                                   <div
                                        className={cn(
                                             'space-y-3 transition-opacity',
                                             loading && 'opacity-60',
                                        )}
                                   >
                                        <div
                                             role="tablist"
                                             aria-label={copy.sheets}
                                             className="flex gap-1 overflow-x-auto"
                                        >
                                             {shown.map((s) => (
                                                  <button
                                                       key={s.id}
                                                       type="button"
                                                       role="tab"
                                                       aria-selected={s.id === current.id}
                                                       onClick={() => setTab(s.id)}
                                                       className={cn(
                                                            'shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap',
                                                            s.id === current.id
                                                                 ? 'bg-brand-700 text-white'
                                                                 : 'bg-paper text-ink-2 hover:text-ink',
                                                       )}
                                                  >
                                                       {s.name}
                                                  </button>
                                             ))}
                                        </div>
                                        <p className="text-xs text-ink-3">
                                             {preview?.ok && `${preview.fileName} · `}
                                             {interpolate(
                                                  current.totalRows === 1 ? copy.row : copy.rows,
                                                  {
                                                       count: localizeDigits(
                                                            current.totalRows,
                                                            locale,
                                                       ),
                                                  },
                                             )}
                                        </p>
                                        <SheetTable
                                             sheet={current}
                                             label={`${copy.preview}: ${current.name}`}
                                        />
                                        {current.totalRows > current.rows.length && (
                                             <p className="text-xs text-ink-3">
                                                  {interpolate(copy.more, {
                                                       count: localizeDigits(
                                                            current.totalRows - current.rows.length,
                                                            locale,
                                                       ),
                                                  })}
                                             </p>
                                        )}
                                   </div>
                              )}
                         </section>
                    </ModalBody>
                    <ModalFooter>
                         <a
                              href={problem ? undefined : `${APP_ROUTES.reportsExport}?${query}`}
                              aria-disabled={Boolean(problem)}
                              download
                              className={cn(
                                   'inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white hover:bg-brand-800',
                                   problem && 'pointer-events-none opacity-50',
                              )}
                         >
                              <Download aria-hidden className="size-4" />
                              {copy.download}
                         </a>
                    </ModalFooter>
               </TokScanModal>
          </>
     )
}
