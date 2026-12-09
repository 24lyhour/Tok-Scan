'use client'

import { useRouter } from 'next/navigation'
import { type FormEvent, useState, useTransition } from 'react'

import { useTranslations } from '@/i18n/client'
import { Field, inputClass, SubmitButton } from '@/shared/components/form'
import { toast } from '@/shared/components/toast'
import { formatMoney, interpolate, usdToKhr } from '@/shared/i18n/format'
import { usePersistedState } from '@/shared/lib/use-persisted-state'

import type { PaymentMethodsErrorCode } from '../validation/errors'
import { EXCHANGE_RATE_LIMITS, exchangeRateSchema } from '../validation/exchange-rate.schema'
import { saveExchangeRate } from './actions'

/**
 * This branch's exchange rate: "1 USD = [4,100] KHR", a live example, Save. What's typed is kept
 * on this device until it's saved (forms are persistent, decided 2026-12-09).
 */
export function ExchangeRateForm({
     outletId,
     rate,
     canEdit,
}: {
     outletId: number
     /** The saved rate */
     rate: number
     canEdit: boolean
}) {
     const { m } = useTranslations('paymentMethods')
     const copy = m.rate
     const router = useRouter()
     // null = nothing typed: show the saved rate
     const [draft, setDraft, clearDraft] = usePersistedState<string | null>(
          `tok-scan:exchange-rate:${outletId}`,
          null,
     )
     const [error, setError] = useState<PaymentMethodsErrorCode | null>(null)
     const [pending, startSaving] = useTransition()

     const value = draft ?? rate.toLocaleString('en-US')
     const check = exchangeRateSchema.safeParse({ rate: value })
     const typed = check.success ? check.data.rate : null
     // Typed and not the saved rate (a wrong one too: Save then says what's wrong)
     const changed = draft !== null && typed !== rate

     const onSubmit = (e: FormEvent<HTMLFormElement>) => {
          e.preventDefault()
          if (!check.success) return setError('rateRange')
          startSaving(async () => {
               const result = await saveExchangeRate({ rate: value })
               if (!result.ok) return setError(result.error)
               clearDraft()
               setError(null)
               toast.success(interpolate(copy.saved, { rate: result.rate.toLocaleString('en-US') }))
               router.refresh()
          })
     }

     return (
          <form onSubmit={onSubmit} noValidate className="space-y-3">
               <Field
                    id="exchange-rate"
                    label={copy.label}
                    hint={copy.hint}
                    error={error ? m.errors[error] : undefined}
               >
                    <div className="flex items-center gap-3">
                         <input
                              id="exchange-rate"
                              name="rate"
                              inputMode="numeric"
                              autoComplete="off"
                              disabled={!canEdit}
                              value={value}
                              min={EXCHANGE_RATE_LIMITS.min}
                              max={EXCHANGE_RATE_LIMITS.max}
                              aria-invalid={error ? true : undefined}
                              aria-describedby={
                                   error ? 'exchange-rate-error' : 'exchange-rate-hint'
                              }
                              onChange={(e) => {
                                   setDraft(e.target.value)
                                   setError(null)
                              }}
                              className={`${inputClass} tabular max-w-48 text-lg font-semibold`}
                         />
                         <span className="text-sm font-semibold text-ink-2">{copy.unit}</span>
                    </div>
               </Field>
               {typed !== null && (
                    <p className="tabular text-sm text-ink-2">
                         {interpolate(copy.example, {
                              amount: formatMoney(usdToKhr(10, typed), 'KHR'),
                         })}
                    </p>
               )}
               {canEdit && (
                    <div className="sm:max-w-48">
                         <SubmitButton
                              pending={pending}
                              disabled={!changed}
                              hint={false}
                              label={copy.save}
                              pendingLabel={copy.saving}
                         />
                    </div>
               )}
          </form>
     )
}
