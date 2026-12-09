'use client'

import { Download, FileSpreadsheet } from 'lucide-react'
import { useEffect, useRef, useState, useTransition } from 'react'

import type { ReportsContent } from '@/i18n/messages'
import { ChoiceChips, Field, inputClass, Select } from '@/shared/components/form'
import { ModalBody, ModalFooter, TokScanModal } from '@/shared/components/tok-scan-modal'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { interpolate, localizeDigits } from '@/shared/i18n/format'
import type { Locale } from '@/shared/i18n/locales'
import { usePersistedState } from '@/shared/lib/use-persisted-state'
import { cn } from '@/shared/lib/utils'

import {
     DEFAULT_EXPORT_CHOICES,
     draftBase,
     EXPORT_CHOICES_KEY,
     EXPORT_DRAFT_KEY,
     type ExportChoices,
     type ExportDraft,
     keptDraft,
     keptShifts,
     keptSheets,
     shiftsToKeep,
} from '../../logic/export-choices'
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
     today,
     branchName,
     shiftOptions,
     m,
     locale,
}: {
     initial: SummaryFilters
     /** The last day there can be sales (the server clamps to it too) */
     today: string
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
     // Kept on this device: the sheets and shifts for every export, and the open dialog (days,
     // branch, tab) while the page shows the same days, so a reload brings it back as it was
     const base = draftBase(initial)
     const [saved, setSaved] = usePersistedState<ExportChoices>(
          EXPORT_CHOICES_KEY,
          DEFAULT_EXPORT_CHOICES,
     )
     const [savedDraft, setDraft] = usePersistedState<ExportDraft | null>(EXPORT_DRAFT_KEY, null)
     const draft = keptDraft(savedDraft, base)
     const open = draft?.open ?? false
     const from = draft?.from ?? initial.from
     const to = draft?.to ?? initial.to
     const scope = draft?.scope ?? initial.scope
     const tab = draft?.tab ?? 'summary'
     const shifts =
          keptShifts(
               draft && draft.shifts !== undefined
                    ? draft.shifts
                    : (initial.shifts ?? saved?.shifts),
               allShifts,
          ) ?? allShifts
     const sheets = keptSheets(saved?.sheets)

     const edit = (patch: Partial<Omit<ExportDraft, 'base'>>) =>
          setDraft((prev) => ({
               ...(keptDraft(prev, base) ?? {
                    base,
                    open: false,
                    from: initial.from,
                    to: initial.to,
                    scope: initial.scope,
                    tab: 'summary',
               }),
               ...patch,
          }))
     const setOpen = (next: boolean) => edit({ open: next })
     const setFrom = (next: string) => edit({ from: next })
     const setTo = (next: string) => edit({ to: next })
     const setScope = (next: SummaryScope) => edit({ scope: next })
     const setTab = (next: ExportSheetId) => edit({ tab: next })
     const setShifts = (next: string[]) => {
          edit({ shifts: next })
          setSaved((prev) => ({
               sheets: keptSheets(prev?.sheets),
               shifts: shiftsToKeep(next, allShifts),
          }))
     }
     const setSheets = (next: ExportSheetId[]) =>
          setSaved((prev) => ({
               sheets: next,
               shifts: Array.isArray(prev?.shifts) ? prev.shifts : null,
          }))

     const [preview, setPreview] = useState<ExportPreview | null>(null)
     const [loading, startLoading] = useTransition()
     /** The latest preview asked for: an older, slower answer never replaces a newer one */
     const latest = useRef(0)

     const problem = !sheets.length ? copy.noSheet : !shifts.length ? copy.noShift : null
     const query = summaryQuery(
          {
               from,
               to,
               scope,
               // Every shift chosen = no filter (shifts added later are included too)
               shifts: shiftsToKeep(shifts, allShifts),
               sheets,
          },
          true,
     )

     // A fresh preview whenever the choices change (a moment after the last change)
     useEffect(() => {
          if (!open || problem) return
          const timer = setTimeout(() => {
               const ask = ++latest.current
               startLoading(async () => {
                    const answer = await previewSalesSummary(query)
                    if (ask === latest.current) setPreview(answer)
               })
          }, 250)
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
                    <ModalBody className="grid gap-5 pb-4 md:grid-cols-[16rem_minmax(0,1fr)]">
                         {/* What goes in the file */}
                         <div className="space-y-5 md:border-r md:border-line md:pr-5">
                              <Group title={copy.period}>
                                   <div className="grid grid-cols-2 gap-3 md:grid-cols-1">
                                        <Field id="export-from" label={m.sales.from}>
                                             <input
                                                  id="export-from"
                                                  type="date"
                                                  value={from}
                                                  max={to < today ? to : today}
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
                                                  max={today}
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
                                             onChange={(e) =>
                                                  setScope(e.target.value as SummaryScope)
                                             }
                                             className={inputClass}
                                        >
                                             <option value="outlet">{branchName}</option>
                                             <option value="all">{m.sales.allBranches}</option>
                                        </Select>
                                   </Field>
                              </Group>
                              <Group
                                   title={copy.shifts}
                                   action={
                                        <AllOrNone
                                             all={shifts.length === allShifts.length}
                                             onChange={(on) => setShifts(on ? allShifts : [])}
                                             m={copy}
                                        />
                                   }
                              >
                                   <ChoiceChips
                                        id="export-shifts"
                                        name="shift"
                                        label={copy.shifts}
                                        multiple
                                        size="sm"
                                        options={shiftOptions.map((s) => ({
                                             value: s.token,
                                             label: s.label,
                                        }))}
                                        value={shifts}
                                        onChange={setShifts}
                                   />
                              </Group>
                              <Group
                                   title={copy.sheets}
                                   action={
                                        <AllOrNone
                                             all={sheets.length === EXPORT_SHEETS.length}
                                             onChange={(on) =>
                                                  setSheets(on ? [...EXPORT_SHEETS] : [])
                                             }
                                             m={copy}
                                        />
                                   }
                              >
                                   <ChoiceChips
                                        id="export-sheets"
                                        name="sheet"
                                        label={copy.sheets}
                                        multiple
                                        size="sm"
                                        options={EXPORT_SHEETS.map((id) => ({
                                             value: id,
                                             label: m.sales.sheets[id],
                                        }))}
                                        value={sheets}
                                        onChange={setSheets}
                                   />
                              </Group>
                         </div>

                         {/* The preview: each sheet as the file will have it */}
                         <section
                              aria-label={copy.preview}
                              aria-busy={loading}
                              className="flex min-w-0 flex-col gap-3"
                         >
                              <h3 className="text-xs font-semibold tracking-[0.08em] text-ink-3 uppercase">
                                   {copy.preview}
                              </h3>
                              {problem ? (
                                   <p
                                        role="alert"
                                        className="rounded-xl border border-dashed border-line p-6 text-center text-sm text-error"
                                   >
                                        {problem}
                                   </p>
                              ) : preview && !preview.ok ? (
                                   <p
                                        role="alert"
                                        className="rounded-xl border border-dashed border-line p-6 text-center text-sm text-error"
                                   >
                                        {copy.failed}
                                   </p>
                              ) : !current ? (
                                   <p className="rounded-xl border border-dashed border-line p-6 text-center text-sm text-ink-3">
                                        {copy.loading}
                                   </p>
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
                                             className="flex gap-1 overflow-x-auto border-b border-line"
                                        >
                                             {shown.map((s) => (
                                                  <button
                                                       key={s.id}
                                                       type="button"
                                                       role="tab"
                                                       aria-selected={s.id === current.id}
                                                       onClick={() => setTab(s.id)}
                                                       className={cn(
                                                            '-mb-px flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 text-sm whitespace-nowrap',
                                                            s.id === current.id
                                                                 ? 'border-brand-700 font-semibold text-brand-700'
                                                                 : 'border-transparent font-medium text-ink-3 hover:text-ink',
                                                       )}
                                                  >
                                                       {s.name}
                                                       <span className="tabular rounded-full bg-paper px-1.5 text-[0.6875rem] font-semibold text-ink-3">
                                                            {localizeDigits(s.totalRows, locale)}
                                                       </span>
                                                  </button>
                                             ))}
                                        </div>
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
                         <div className="flex w-full flex-wrap items-center justify-between gap-3">
                              {/* The file: its name and how many sheets */}
                              <p className="flex min-w-0 items-center gap-2 text-sm text-ink-2">
                                   <FileSpreadsheet
                                        aria-hidden
                                        className="size-5 shrink-0 text-brand-700"
                                   />
                                   <span className="truncate font-medium">
                                        {preview?.ok ? preview.fileName : ''}
                                   </span>
                                   {preview?.ok && !problem && (
                                        <span className="shrink-0 text-xs text-ink-3">
                                             {interpolate(copy.sheetCount, {
                                                  count: localizeDigits(
                                                       preview.sheets.length,
                                                       locale,
                                                  ),
                                             })}
                                        </span>
                                   )}
                              </p>
                              <a
                                   href={
                                        problem ? undefined : `${APP_ROUTES.reportsExport}?${query}`
                                   }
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
                         </div>
                    </ModalFooter>
               </TokScanModal>
          </>
     )
}

/** One block of export options: a small heading (+ an action on the right), then its controls */
function Group({
     title,
     action,
     children,
}: {
     title: string
     action?: React.ReactNode
     children: React.ReactNode
}) {
     return (
          <div className="space-y-2.5">
               <div className="flex items-center justify-between gap-2">
                    {/* Visible heading; each control has its own accessible name */}
                    <p
                         aria-hidden
                         className="text-xs font-semibold tracking-[0.08em] text-ink-3 uppercase"
                    >
                         {title}
                    </p>
                    {action}
               </div>
               {children}
          </div>
     )
}

/** "All" / "None" for a group of chips */
function AllOrNone({
     all,
     onChange,
     m,
}: {
     all: boolean
     onChange: (all: boolean) => void
     m: Pick<ReportsContent['export'], 'selectAll' | 'selectNone'>
}) {
     return (
          <button
               type="button"
               onClick={() => onChange(!all)}
               className="text-xs font-semibold text-brand-700 hover:underline"
          >
               {all ? m.selectNone : m.selectAll}
          </button>
     )
}
