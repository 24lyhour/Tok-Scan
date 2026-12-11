'use client'

import { CalendarCheck, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState, useTransition } from 'react'
import { Button } from 'react-aria-components'

import { useTranslations } from '@/i18n/client'
import { ChoiceChips, Field, inputClass } from '@/shared/components/form'
import { TokScanConfirmModal, TokScanFormModal } from '@/shared/components/tok-scan-modal'
import { TableCard, TokScanTable, type TableColumn } from '@/shared/components/tok-scan-table'
import { toast } from '@/shared/components/toast'
import { StatusPill, type StatusTone } from '@/shared/components/ui/status-pill'
import { formatDateTime, formatMoney, interpolate, usdToKhr } from '@/shared/i18n/format'
import { dayAtRestaurant, nextDay } from '@/shared/lib/time'
import { formValues } from '@/shared/lib/validation'

import type { ExchangeRateRow, RateStatus } from '../types'
import { validate } from '../validation/errors'
import {
     EXCHANGE_RATE_FIELDS,
     EXCHANGE_RATE_LIMITS,
     exchangeRateSchema,
} from '../validation/exchange-rate.schema'
import { activateRate, deleteRate, type RateResult, saveRate } from './actions'

const iconButton =
     'flex size-8 cursor-pointer items-center justify-center rounded-lg text-ink-3 outline-none hover:bg-paper hover:text-ink data-focus-visible:ring-3 data-focus-visible:ring-brand-300 disabled:opacity-50'

/** Rates shown before "Show all" */
const SHORT_LIST = 5

const STATUS_TONES: Record<RateStatus, StatusTone> = {
     scheduled: 'progress',
     inUse: 'success',
     earlier: 'neutral',
}

/**
 * A branch's exchange rates (decided 2026-12-11), newest first: scheduled ones (from a later day)
 * on top, then the one in use, then earlier ones. Add rate = in use now, or from 00:00 of a later
 * day; Use today = an earlier or scheduled rate in use from now on; Edit corrects a rate; Delete
 * removes one (the one before is in use again; the last rate that started stays).
 */
export function ExchangeRatesList({
     rows,
     canEdit,
     automatic,
}: {
     rows: ExchangeRateRow[]
     canEdit: boolean
     /** On Automatic, a rate added by hand is in use until the next daily update changes it */
     automatic: boolean
}) {
     const { m, locale } = useTranslations('paymentMethods')
     const copy = m.rate.list
     const common = useTranslations('common').m
     const [adding, setAdding] = useState(false)
     const [editing, setEditing] = useState<ExchangeRateRow | null>(null)
     const [pending, startTransition] = useTransition()
     const started = rows.filter((r) => r.status !== 'scheduled').length
     // The latest few first (scheduled, in use, the last earlier ones); the rest on "Show all"
     const [showAll, setShowAll] = useState(false)
     const shown = showAll ? rows : rows.slice(0, SHORT_LIST)

     const run = (task: () => Promise<RateResult>, done: string) =>
          startTransition(async () => {
               const result = await task()
               if (!result.ok) return void toast.error(m.errors[result.error])
               toast.success(
                    interpolate(done, { rate: (result.rate ?? 0).toLocaleString('en-US') }),
               )
          })

     const columns: TableColumn<ExchangeRateRow>[] = [
          {
               id: 'rate',
               header: copy.columns.rate,
               cell: (r) => (
                    <span className="tabular font-semibold text-ink">
                         {interpolate(copy.rateValue, { rate: r.rate.toLocaleString('en-US') })}
                    </span>
               ),
          },
          {
               id: 'from',
               header: copy.columns.from,
               className: 'text-ink-2',
               cell: (r) =>
                    r.activeFrom ? (
                         <span className="tabular">{formatDateTime(r.activeFrom, locale)}</span>
                    ) : (
                         copy.fromSetup
                    ),
          },
          {
               id: 'source',
               header: copy.columns.source,
               className: 'text-ink-2',
               cell: (r) =>
                    r.source === 'market' && r.marketRate !== null
                         ? interpolate(copy.sources.marketOf, {
                                rate: r.marketRate.toLocaleString('en-US', {
                                     maximumFractionDigits: 2,
                                }),
                           })
                         : copy.sources[r.source],
          },
          {
               id: 'status',
               header: copy.columns.status,
               cell: (r) => (
                    <StatusPill tone={STATUS_TONES[r.status]}>{copy.statuses[r.status]}</StatusPill>
               ),
          },
     ]
     if (canEdit) {
          columns.push({
               id: 'actions',
               header: copy.columns.actions,
               srOnlyHeader: true,
               align: 'right',
               className: 'w-52',
               cell: (row) => {
                    if (row.id === null) return null
                    const id = row.id
                    const label = interpolate(copy.rateValue, {
                         rate: row.rate.toLocaleString('en-US'),
                    })
                    // The rate in use, with no earlier rate to fall back on, stays
                    const keep = row.status !== 'scheduled' && started <= 1
                    return (
                         <span className="flex items-center justify-end gap-1">
                              {row.status !== 'inUse' && (
                                   <button
                                        type="button"
                                        disabled={pending}
                                        aria-label={[copy.useToday, label].join(' · ')}
                                        onClick={() => run(() => activateRate(id), copy.usedToday)}
                                        className="mr-1 inline-flex h-8 items-center gap-1.5 rounded-lg border border-brand-700 px-2.5 text-xs font-semibold whitespace-nowrap text-brand-700 hover:bg-brand-50 disabled:opacity-50"
                                   >
                                        <CalendarCheck aria-hidden className="size-3.5" />
                                        {copy.useToday}
                                   </button>
                              )}
                              <button
                                   type="button"
                                   title={copy.edit}
                                   aria-label={[copy.edit, label].join(' · ')}
                                   onClick={() => setEditing(row)}
                                   className={iconButton}
                              >
                                   <Pencil aria-hidden className="size-4" />
                              </button>
                              <TokScanConfirmModal
                                   title={interpolate(copy.deleteTitle, { rate: label })}
                                   description={
                                        keep
                                             ? m.errors.lastRate
                                             : row.status === 'scheduled'
                                               ? copy.deleteScheduled
                                               : row.status === 'inUse'
                                                 ? copy.deleteInUse
                                                 : copy.deleteBody
                                   }
                                   trigger={
                                        <Button
                                             aria-label={[copy.delete, label].join(' · ')}
                                             className={`${iconButton} hover:text-error`}
                                        >
                                             <Trash2 aria-hidden className="size-4" />
                                        </Button>
                                   }
                                   actions={(close) => (
                                        <>
                                             <button
                                                  type="button"
                                                  onClick={close}
                                                  className="h-11 rounded-xl border border-line px-5 text-sm font-semibold text-ink hover:bg-paper"
                                             >
                                                  {common.actions.cancel}
                                             </button>
                                             {!keep && (
                                                  <button
                                                       type="button"
                                                       disabled={pending}
                                                       onClick={() => {
                                                            run(() => deleteRate(id), copy.deleted)
                                                            close()
                                                       }}
                                                       className="h-11 rounded-xl bg-error px-5 text-sm font-semibold text-white hover:bg-error/90 disabled:opacity-60"
                                                  >
                                                       {copy.delete}
                                                  </button>
                                             )}
                                        </>
                                   )}
                              />
                         </span>
                    )
               },
          })
     }

     return (
          <div className="space-y-3">
               <div className="flex flex-wrap items-center gap-3">
                    <p className="min-w-0 flex-1 text-sm text-ink-2">
                         {automatic ? copy.introAuto : copy.intro}
                    </p>
                    {canEdit && (
                         <button
                              type="button"
                              onClick={() => setAdding(true)}
                              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800"
                         >
                              <Plus aria-hidden className="size-4" />
                              {copy.add}
                         </button>
                    )}
               </div>
               <TableCard>
                    <TokScanTable
                         columns={columns}
                         rows={shown}
                         rowKey={(r) => r.id ?? 'setup'}
                         empty={copy.empty}
                         caption={copy.caption}
                         minWidth="44rem"
                    />
               </TableCard>
               {rows.length > SHORT_LIST && (
                    <button
                         type="button"
                         onClick={() => setShowAll(!showAll)}
                         aria-expanded={showAll}
                         className="inline-flex h-9 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-brand-700 hover:bg-brand-50"
                    >
                         {showAll ? copy.showFewer : copy.showAll}
                         {!showAll && (
                              <span className="tabular inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-50 px-1.5 text-xs font-bold text-brand-700">
                                   {rows.length}
                              </span>
                         )}
                    </button>
               )}

               {/* Mounted only while open: each new rate starts at "Now" */}
               {adding && <RateFormModal isOpen onOpenChange={setAdding} />}
               {editing && (
                    <RateFormModal
                         key={editing.id}
                         row={editing}
                         isOpen
                         onOpenChange={(open) => !open && setEditing(null)}
                    />
               )}
          </div>
     )
}

/**
 * Add a rate (no `row`) — in use now, or from 00:00 of a later day — or correct one. A scheduled
 * rate can also move to another day; one that started keeps its place.
 */
function RateFormModal({
     isOpen,
     onOpenChange,
     row,
}: {
     isOpen: boolean
     onOpenChange: (open: boolean) => void
     row?: ExchangeRateRow
}) {
     const { m } = useTranslations('paymentMethods')
     const copy = m.rate
     const tomorrow = nextDay(dayAtRestaurant())
     const scheduledDay =
          row?.status === 'scheduled' && row.activeFrom
               ? dayAtRestaurant(new Date(row.activeFrom))
               : null
     const [typed, setTyped] = useState(row ? row.rate.toLocaleString('en-US') : '')
     const [starts, setStarts] = useState<'now' | 'later'>(scheduledDay ? 'later' : 'now')
     const check = exchangeRateSchema.shape.rate.safeParse(typed)
     // Adding, or a scheduled rate: when it starts can be chosen
     const choosesStart = !row || scheduledDay !== null

     return (
          <TokScanFormModal
               title={row ? copy.list.editTitle : copy.list.addTitle}
               draftKey={row ? `exchange-rate-${row.id}` : 'exchange-rate-new'}
               isOpen={isOpen}
               onOpenChange={onOpenChange}
               action={saveRate}
               validate={(data) => validate(exchangeRateSchema, formValues(data))}
               fields={EXCHANGE_RATE_FIELDS}
               submitLabel={copy.save}
               pendingLabel={copy.saving}
               errorText={(code) => m.errors[code]}
          >
               {(form) => (
                    <div className="space-y-4 pb-2">
                         {row && <input type="hidden" name="id" value={row.id ?? ''} />}
                         <Field
                              id={form.id('rate')}
                              label={copy.label}
                              hint={copy.hint}
                              error={form.error('rate')}
                              required
                         >
                              <div className="flex items-center gap-3">
                                   <input
                                        {...form.fieldProps('rate')}
                                        required
                                        autoFocus
                                        inputMode="numeric"
                                        autoComplete="off"
                                        min={EXCHANGE_RATE_LIMITS.min}
                                        max={EXCHANGE_RATE_LIMITS.max}
                                        placeholder="4,100"
                                        defaultValue={row ? row.rate.toLocaleString('en-US') : ''}
                                        onChange={(e) => {
                                             setTyped(e.target.value)
                                             form.clearError('rate')
                                        }}
                                        className={`${inputClass} tabular max-w-48 text-lg font-semibold`}
                                   />
                                   <span className="text-sm font-semibold text-ink-2">
                                        {copy.unit}
                                   </span>
                              </div>
                         </Field>
                         {check.success && (
                              <p className="tabular text-sm text-ink-2">
                                   {interpolate(copy.example, {
                                        amount: formatMoney(usdToKhr(10, check.data), 'KHR'),
                                   })}
                              </p>
                         )}
                         {choosesStart && (
                              <Field
                                   id="rate-starts"
                                   label={copy.list.starts}
                                   error={form.error('startsOn')}
                              >
                                   <div className="space-y-3">
                                        <ChoiceChips
                                             id="rate-starts"
                                             name="starts"
                                             label={copy.list.starts}
                                             size="sm"
                                             value={starts}
                                             onChange={(next) => {
                                                  setStarts(next)
                                                  form.clearError('startsOn')
                                             }}
                                             options={[
                                                  { value: 'now', label: copy.list.startsNow },
                                                  { value: 'later', label: copy.list.startsLater },
                                             ]}
                                        />
                                        {starts === 'later' && (
                                             <div>
                                                  <input
                                                       {...form.fieldProps('startsOn')}
                                                       type="date"
                                                       aria-label={copy.list.startsOn}
                                                       min={tomorrow}
                                                       defaultValue={scheduledDay ?? tomorrow}
                                                       onChange={() => form.clearError('startsOn')}
                                                       className={`${inputClass} tabular max-w-48`}
                                                  />
                                                  <p className="mt-1.5 text-xs text-ink-3">
                                                       {copy.list.startsHint}
                                                  </p>
                                             </div>
                                        )}
                                   </div>
                              </Field>
                         )}
                         <p className="text-xs text-ink-3">
                              {row
                                   ? copy.list.editNote
                                   : starts === 'later'
                                     ? copy.list.scheduleNote
                                     : copy.list.addNote}
                         </p>
                    </div>
               )}
          </TokScanFormModal>
     )
}
