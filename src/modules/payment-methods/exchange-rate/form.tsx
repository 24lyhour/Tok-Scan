'use client'

import { RefreshCw, TriangleAlert } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { type FormEvent, useState, useTransition } from 'react'

import { useLocale, useTranslations } from '@/i18n/client'
import { RATE_ROUNDINGS, type RateMode, type RateRounding } from '@/modules/tenancy/rules'
import { ChoiceChips, Field, inputClass, SubmitButton } from '@/shared/components/form'
import { toast } from '@/shared/components/toast'
import { formatDateTime, formatMoney, interpolate, usdToKhr } from '@/shared/i18n/format'
import { usePersistedState } from '@/shared/lib/use-persisted-state'

import {
     autoRate,
     isMarketRateStale,
     MARKET_RATE_SOURCE,
     type RateSettings,
} from '../logic/exchange-rate'
import type { PaymentMethodsErrorCode } from '../validation/errors'
import { autoRateSchema } from '../validation/exchange-rate.schema'
import { type RateResult, saveRateMode } from './actions'

/** What's chosen and not saved yet; a field left out shows the saved value */
type Draft = { mode?: RateMode; rounding?: `${RateRounding}`; adjust?: string }

const rateText = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 2 })

/**
 * How this branch's exchange rate changes (decided 2026-12-11): Manual — the owner adds rates to
 * the list below — or Automatic — today's market rate, rounded and adjusted, checked once a day (a
 * new row in the list when it changes). Above: the rate in use now. What's chosen is kept on this
 * device until it's saved (forms are persistent, decided 2026-12-09).
 */
export function ExchangeRateForm({
     outletId,
     settings,
     canEdit,
}: {
     outletId: number
     /** What's saved on the branch */
     settings: RateSettings
     canEdit: boolean
}) {
     const { m } = useTranslations('paymentMethods')
     const copy = m.rate
     const locale = useLocale()
     const router = useRouter()
     const [draft, setDraft, clearDraft] = usePersistedState<Draft>(
          `tok-scan:exchange-rate:v2:${outletId}`,
          {},
     )
     const [error, setError] = useState<PaymentMethodsErrorCode | null>(null)
     const [pending, startSaving] = useTransition()
     const [refreshing, startRefresh] = useTransition()

     const edit = (patch: Draft) => {
          setDraft({ ...draft, ...patch })
          setError(null)
     }

     const mode = draft.mode ?? settings.mode
     const rounding = draft.rounding ?? (String(settings.rounding) as `${RateRounding}`)
     const adjustValue = draft.adjust ?? String(settings.adjust)
     const auto = autoRateSchema.safeParse({ rounding, adjust: adjustValue })

     /** Automatic: the rate it would use with these settings (null: no market rate yet) */
     const preview =
          mode === 'auto' && auto.success && settings.market !== null
               ? autoRate(settings.market, auto.data.rounding, auto.data.adjust)
               : null

     const changed =
          mode !== settings.mode ||
          (mode === 'auto' &&
               (!auto.success ||
                    auto.data.rounding !== settings.rounding ||
                    auto.data.adjust !== settings.adjust))

     const done = (result: RateResult, message: string) => {
          if (!result.ok) return setError(result.error)
          clearDraft()
          setError(null)
          if (result.stale) toast.error(m.errors.rateSource)
          toast.success(
               interpolate(message, {
                    rate: (result.rate ?? settings.rate).toLocaleString('en-US'),
               }),
          )
          router.refresh()
     }

     const onSubmit = (e: FormEvent<HTMLFormElement>) => {
          e.preventDefault()
          if (mode === 'manual')
               return startSaving(async () =>
                    done(await saveRateMode({ mode: 'manual' }), copy.manualSaved),
               )
          if (!auto.success) {
               const code = auto.error.issues[0]?.message
               return setError(code === 'roundingInvalid' ? code : 'adjustRange')
          }
          startSaving(async () =>
               done(await saveRateMode({ mode, rounding, adjust: adjustValue }), copy.saved),
          )
     }

     // Same saved settings, today's market rate
     const refresh = () =>
          startRefresh(async () =>
               done(
                    await saveRateMode({
                         mode: 'auto',
                         rounding: settings.rounding,
                         adjust: settings.adjust,
                    }),
                    copy.auto.refreshed,
               ),
          )

     const stale = settings.mode === 'auto' && isMarketRateStale(settings.marketAt)
     const adjustError =
          error !== null && error !== 'roundingInvalid' && error !== 'rateSource' ? error : null

     return (
          <form onSubmit={onSubmit} noValidate className="space-y-4">
               <div
                    data-testid="rate-in-use"
                    className="flex flex-wrap items-baseline gap-x-3 gap-y-1 rounded-xl border border-line bg-paper p-3"
               >
                    <span className="text-sm text-ink-2">{copy.inUse}</span>
                    <span className="tabular text-lg font-semibold text-ink">
                         {interpolate(copy.rateValue, {
                              rate: settings.rate.toLocaleString('en-US'),
                         })}
                    </span>
                    <span className="tabular text-sm text-ink-2">
                         {interpolate(copy.example, {
                              amount: formatMoney(usdToKhr(10, settings.rate), 'KHR'),
                         })}
                    </span>
               </div>

               <Field id="rate-mode" label={copy.modeLabel} hint={copy.modeHints[mode]}>
                    <ChoiceChips
                         id="rate-mode"
                         name="mode"
                         label={copy.modeLabel}
                         value={mode}
                         onChange={(next) => canEdit && edit({ mode: next })}
                         options={[
                              { value: 'manual', label: copy.modes.manual },
                              { value: 'auto', label: copy.modes.auto },
                         ]}
                    />
               </Field>

               {mode === 'auto' && (
                    <div className="space-y-4">
                         <div
                              data-testid="market-rate"
                              className="rounded-xl border border-line bg-white p-3 text-sm text-ink-2"
                         >
                              {settings.market !== null && settings.marketAt ? (
                                   <p className="tabular">
                                        {interpolate(copy.auto.market, {
                                             rate: rateText(settings.market),
                                             date: formatDateTime(settings.marketAt, locale),
                                        })}
                                   </p>
                              ) : (
                                   <p>{copy.auto.firstFetch}</p>
                              )}
                              {stale && settings.market !== null && (
                                   <p className="mt-1 flex items-start gap-1.5 text-ink">
                                        <TriangleAlert
                                             aria-hidden
                                             className="mt-0.5 size-4 shrink-0 text-saffron-600"
                                        />
                                        {copy.auto.stale}
                                   </p>
                              )}
                              <p className="mt-1 text-xs">
                                   <a
                                        href={MARKET_RATE_SOURCE.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="font-medium text-brand-700 underline-offset-2 hover:underline"
                                   >
                                        {MARKET_RATE_SOURCE.label}
                                   </a>
                              </p>
                         </div>
                         <Field
                              id="rate-rounding"
                              label={copy.auto.rounding}
                              error={error === 'roundingInvalid' ? m.errors[error] : undefined}
                         >
                              <ChoiceChips
                                   id="rate-rounding"
                                   name="rounding"
                                   label={copy.auto.rounding}
                                   size="sm"
                                   value={rounding}
                                   onChange={(next) => canEdit && edit({ rounding: next })}
                                   options={RATE_ROUNDINGS.map((r) => ({
                                        value: String(r) as `${RateRounding}`,
                                        label:
                                             r === 1
                                                  ? copy.auto.exact
                                                  : interpolate(copy.auto.nearest, { step: r }),
                                   }))}
                              />
                         </Field>
                         <Field
                              id="rate-adjust"
                              label={copy.auto.adjust}
                              hint={copy.auto.adjustHint}
                              error={adjustError ? m.errors[adjustError] : undefined}
                         >
                              <div className="flex items-center gap-3">
                                   <input
                                        id="rate-adjust"
                                        name="adjust"
                                        autoComplete="off"
                                        disabled={!canEdit}
                                        value={adjustValue}
                                        aria-invalid={adjustError ? true : undefined}
                                        aria-describedby={
                                             adjustError ? 'rate-adjust-error' : 'rate-adjust-hint'
                                        }
                                        onChange={(e) => edit({ adjust: e.target.value })}
                                        className={`${inputClass} tabular max-w-32 font-semibold`}
                                   />
                                   <span className="text-sm font-semibold text-ink-2">
                                        {copy.unit}
                                   </span>
                              </div>
                         </Field>
                         {preview !== null && (
                              <p
                                   className="tabular text-sm font-semibold text-ink"
                                   data-testid="rate-preview"
                              >
                                   {interpolate(copy.auto.used, {
                                        rate: preview.toLocaleString('en-US'),
                                   })}
                              </p>
                         )}
                    </div>
               )}

               {error === 'rateSource' && (
                    <p role="alert" className="text-sm text-error">
                         {m.errors.rateSource}
                    </p>
               )}

               {canEdit && (changed || settings.mode === 'auto') && (
                    <div className="flex flex-wrap items-start gap-3">
                         {changed && (
                              <div className="w-full sm:w-48">
                                   <SubmitButton
                                        pending={pending}
                                        disabled={refreshing}
                                        hint={false}
                                        label={copy.save}
                                        pendingLabel={copy.saving}
                                   />
                              </div>
                         )}
                         {settings.mode === 'auto' && mode === 'auto' && !changed && (
                              <button
                                   type="button"
                                   onClick={refresh}
                                   disabled={refreshing || pending}
                                   className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-line bg-white px-3 text-sm font-semibold text-ink hover:bg-paper disabled:opacity-50"
                              >
                                   <RefreshCw
                                        aria-hidden
                                        className={`size-4 ${refreshing ? 'animate-spin' : ''}`}
                                   />
                                   {refreshing ? copy.auto.refreshing : copy.auto.refresh}
                              </button>
                         )}
                    </div>
               )}
          </form>
     )
}
