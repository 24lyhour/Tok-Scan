'use client'

import { Percent, X } from 'lucide-react'
import { useState } from 'react'

import { useTranslations } from '@/i18n/client'
import { Field, inputClass } from '@/shared/components/form'
import { interpolate } from '@/shared/i18n/format'
import { cn } from '@/shared/lib/utils'

import { DISCOUNT_LIMITS } from '../../collections/discounts/constants'
import { typedAmount } from '../../drawer/components/drawer-ui'
import {
     type OfflineDiscount,
     offlineDiscountProblem,
     type OfflineSnapshot,
} from '../../logic/offline-sale'

/**
 * "% Discount" while charging with no internet (decided 2026-12-17): up to 10 % by whoever takes
 * payments, more only by a manager or the owner signed in here (a manager's PIN can't be checked
 * offline), with the reason. Applied: the bill shows it; Remove takes it off.
 */
export function OfflineDiscountBox({
     can,
     value,
     onChange,
}: {
     can: OfflineSnapshot['can']
     value: OfflineDiscount | null
     onChange: (discount: OfflineDiscount | null) => void
}) {
     const { m } = useTranslations('billing')
     const copy = m.offline.discount
     const [open, setOpen] = useState(false)
     const [percent, setPercent] = useState('')
     const [reason, setReason] = useState('')
     const [tried, setTried] = useState(false)

     if (!can.discount && !can.bigDiscount) return null

     if (value) {
          return (
               <div className="flex items-center gap-3 rounded-2xl border border-line bg-paper/60 px-4 py-3 text-sm">
                    <Percent aria-hidden className="size-4 shrink-0 text-brand-700" />
                    <span className="min-w-0 flex-1 text-ink">
                         {interpolate(copy.applied, {
                              percent: String(value.percent),
                              reason: value.reason,
                         })}
                    </span>
                    <button
                         type="button"
                         onClick={() => onChange(null)}
                         className="h-9 shrink-0 rounded-xl border border-line bg-white px-3 font-semibold text-ink hover:bg-paper"
                    >
                         {copy.remove}
                    </button>
               </div>
          )
     }

     if (!open) {
          return (
               <button
                    type="button"
                    onClick={() => setOpen(true)}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-dashed border-brand-500 px-4 text-sm font-semibold text-brand-700 hover:bg-brand-50"
               >
                    <Percent aria-hidden className="size-4" />
                    {copy.add}
               </button>
          )
     }

     const typed = typedAmount(percent)
     const problem =
          typed === null || percent.trim() === '' ? 'invalid' : offlineDiscountProblem(typed, can)
     const percentError = tried
          ? problem === 'invalid'
               ? m.errors.discountInvalid
               : problem === 'notAllowed'
                 ? copy.needsManager
                 : undefined
          : undefined
     const reasonError = tried && !reason.trim() ? m.errors.required : undefined

     const apply = () => {
          setTried(true)
          if (problem || typed === null || !reason.trim()) return
          onChange({ percent: typed, reason: reason.trim() })
          setOpen(false)
          setPercent('')
          setReason('')
          setTried(false)
     }

     return (
          <section className="space-y-3 rounded-2xl border border-line bg-paper/60 p-4">
               <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-ink">{copy.add}</h3>
                    <button
                         type="button"
                         onClick={() => setOpen(false)}
                         aria-label={m.offline.discount.cancel}
                         className="flex size-8 items-center justify-center rounded-lg text-ink-2 hover:bg-white hover:text-ink"
                    >
                         <X aria-hidden className="size-4" />
                    </button>
               </div>
               <div className="grid gap-3 sm:grid-cols-[8rem_1fr]">
                    <Field
                         id="offline-discount-percent"
                         label={copy.percent}
                         required
                         error={percentError}
                    >
                         <input
                              id="offline-discount-percent"
                              inputMode="decimal"
                              autoComplete="off"
                              required
                              aria-invalid={percentError ? true : undefined}
                              value={percent}
                              onChange={(e) => setPercent(e.target.value)}
                              className={cn(inputClass, 'tabular')}
                         />
                    </Field>
                    <Field
                         id="offline-discount-reason"
                         label={copy.reason}
                         required
                         error={reasonError}
                    >
                         <input
                              id="offline-discount-reason"
                              autoComplete="off"
                              required
                              maxLength={DISCOUNT_LIMITS.reason}
                              aria-invalid={reasonError ? true : undefined}
                              value={reason}
                              onChange={(e) => setReason(e.target.value)}
                              className={inputClass}
                         />
                    </Field>
               </div>
               {!can.bigDiscount && <p className="text-xs text-ink-2">{copy.upTo}</p>}
               <button
                    type="button"
                    onClick={apply}
                    className="h-10 rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800"
               >
                    {copy.apply}
               </button>
          </section>
     )
}
