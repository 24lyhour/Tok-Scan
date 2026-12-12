'use client'

import { ChevronLeft, CreditCard, FlaskConical, Info, ShieldCheck } from 'lucide-react'
import { useState } from 'react'

import { useTranslations } from '@/i18n/client'
import { Field, inputClass } from '@/shared/components/form'
import { CARD_SCHEMES, mmss, PAYMENT_LOGOS, useCountdown } from '@/shared/components/payment'
import { interpolate } from '@/shared/i18n/format'
import { cn } from '@/shared/lib/utils'

import {
     cardDigits,
     cardType,
     checkTestCard,
     groupCardNumber,
     TEST_CARD_DECLINED,
     TEST_OTP,
     type TestCardField,
} from '../../logic/test-card'

/** ABA's window's main button: grey until the card is filled in, then green */
const ABA_BUTTON =
     'inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl px-5 text-base font-semibold transition-colors'
const ABA_BUTTON_READY = 'bg-brand-700 text-white hover:bg-brand-800'
const ABA_BUTTON_WAIT = 'bg-line text-ink-3'

/** Card number · MM/YY · CVV, as ABA's card window asks (no name on card) */
type CardFields = Exclude<TestCardField, 'name'>

/**
 * LOCAL FAKE BANK ONLY: a pretend ABA card window, laid out as ABA's guide shows it
 * ("Credit/Debit Card": card number with the card logos, expiry date, CVV, "Save card for future
 * payments", subtotal / total, Pay — grey until filled in), then a pretend 3-D Secure code. Paying,
 * or linking a card for auto-renew (no amount: "Save card"). Checked here in the browser; nothing
 * typed leaves it except the outcome and the card's type + last 4 digits.
 */
export function FakeCardPage({
     submitLabel,
     amountUsd,
     expiresAt,
     saveCard,
     holder,
     busy,
     onAnswer,
     onCancel,
}: {
     /** "Pay $49.00" · "Save card" */
     submitLabel: string
     /** Shown as subtotal / total; none when only linking a card */
     amountUsd?: number
     /** The payment's time left, in the header */
     expiresAt?: string
     /** The card is kept for auto-renew ("Save card for future payments" ticked) */
     saveCard: boolean
     holder: string
     busy: boolean
     /** The pretend bank's answer: the test card's type + last 4 digits only, never its number */
     onAnswer: (
          outcome: 'approved' | 'declined',
          testCard: { type: string; last4: string } | undefined,
     ) => void
     onCancel: () => void
}) {
     const { m } = useTranslations('subscriptions')
     const copy = m.card.fake
     const [card, setCard] = useState<Record<CardFields, string>>({
          number: '',
          expiry: '',
          cvv: '',
     })
     const [errors, setErrors] = useState<Partial<Record<CardFields, string>>>({})
     const [otpStep, setOtpStep] = useState(false)
     const [otp, setOtp] = useState('')
     const [otpError, setOtpError] = useState(false)

     const digits = cardDigits(card.number)
     const type = cardType(digits)
     const filled = digits.length >= 13 && card.expiry.length === 5 && card.cvv.length >= 3
     const total = amountUsd === undefined ? null : `${amountUsd.toFixed(2)} USD`

     const pay = () => {
          const found = checkTestCard({ ...card, name: holder || 'tok-scan' }, new Date())
          setErrors(
               Object.fromEntries(Object.entries(found).map(([f, code]) => [f, copy.errors[code]])),
          )
          if (Object.keys(found).length === 0) setOtpStep(true)
     }

     const confirm = () => {
          if (otp.trim() !== TEST_OTP) {
               setOtpError(true)
               return
          }
          onAnswer(
               digits === TEST_CARD_DECLINED ? 'declined' : 'approved',
               type ? { type, last4: digits.slice(-4) } : undefined,
          )
     }

     const input = (
          name: CardFields,
          props: { placeholder: string; maxLength: number; type?: string },
          format: (v: string) => string,
          after?: React.ReactNode,
     ) => (
          <div className="relative">
               <input
                    id={`test-card-${name}`}
                    inputMode="numeric"
                    autoComplete="off"
                    {...props}
                    value={card[name]}
                    onChange={(e) => setCard((c) => ({ ...c, [name]: format(e.target.value) }))}
                    aria-invalid={!!errors[name]}
                    className={cn(inputClass, after && 'pe-14')}
               />
               {after}
          </div>
     )

     return (
          <div className="space-y-4" data-testid="test-card-page">
               <p className="flex items-start gap-2 rounded-xl bg-saffron-50 p-3 text-sm text-ink">
                    <FlaskConical aria-hidden className="mt-0.5 size-4 shrink-0 text-saffron-600" />
                    {copy.banner}
               </p>

               <div className="overflow-hidden rounded-2xl border border-line bg-white">
                    <div className="flex items-center gap-2 px-4 pt-4">
                         <button
                              type="button"
                              onClick={otpStep ? () => setOtpStep(false) : onCancel}
                              aria-label={copy.back}
                              className="grid size-8 place-items-center rounded-lg text-ink hover:bg-paper"
                         >
                              <ChevronLeft aria-hidden className="size-5" />
                         </button>
                         <p className="flex-1 text-lg font-semibold text-ink">{copy.title}</p>
                         {expiresAt && <TimeLeft expiresAt={expiresAt} />}
                         <span className="text-[10px] font-bold tracking-widest text-ink-3 italic">
                              ABA PAYWAY
                         </span>
                    </div>

                    {!otpStep ? (
                         <form
                              noValidate
                              onSubmit={(e) => {
                                   e.preventDefault()
                                   pay()
                              }}
                         >
                              <div className="space-y-4 px-4 pt-4 pb-4">
                                   <div className="relative">
                                        {/* ABA's window shows the card logos beside the label */}
                                        {/* eslint-disable-next-line @next/next/no-img-element -- a tiny static SVG from /public */}
                                        <img
                                             src={PAYMENT_LOGOS.cardSchemes}
                                             alt={CARD_SCHEMES}
                                             width={72}
                                             height={10}
                                             className="absolute end-0 top-1 h-2.5 w-auto"
                                        />
                                        <Field
                                             id="test-card-number"
                                             label={copy.fields.number}
                                             error={errors.number}
                                             required
                                        >
                                             {input(
                                                  'number',
                                                  {
                                                       placeholder: copy.fields.number,
                                                       maxLength: 23,
                                                  },
                                                  groupCardNumber,
                                                  type && (
                                                       <span className="absolute inset-y-0 end-3 grid place-items-center text-xs font-semibold text-brand-700">
                                                            {type}
                                                       </span>
                                                  ),
                                             )}
                                        </Field>
                                   </div>
                                   <div className="grid grid-cols-2 gap-3">
                                        <Field
                                             id="test-card-expiry"
                                             label={copy.fields.expiry}
                                             error={errors.expiry}
                                             required
                                        >
                                             {input(
                                                  'expiry',
                                                  { placeholder: 'MM / YY', maxLength: 5 },
                                                  (v) => {
                                                       const d = cardDigits(v).slice(0, 4)
                                                       return d.length > 2
                                                            ? `${d.slice(0, 2)}/${d.slice(2)}`
                                                            : d
                                                  },
                                             )}
                                        </Field>
                                        <Field
                                             id="test-card-cvv"
                                             label={copy.fields.cvv}
                                             error={errors.cvv}
                                             required
                                        >
                                             {input(
                                                  'cvv',
                                                  {
                                                       placeholder: '000',
                                                       maxLength: 4,
                                                       type: 'password',
                                                  },
                                                  (v) => cardDigits(v).slice(0, 4),
                                                  <CreditCard
                                                       aria-hidden
                                                       className="pointer-events-none absolute inset-y-0 end-3 my-auto size-5 text-ink-3"
                                                  />,
                                             )}
                                        </Field>
                                   </div>
                                   <label className="flex items-center gap-2 text-sm text-ink-2">
                                        <input
                                             type="checkbox"
                                             checked={saveCard}
                                             readOnly
                                             disabled
                                             className="size-4 accent-brand-700"
                                        />
                                        {copy.saveCard}
                                        <Info
                                             aria-label={copy.saveCardInfo}
                                             className="size-3.5 text-ink-3"
                                        />
                                   </label>
                              </div>

                              {total && (
                                   <div className="space-y-2 bg-paper px-4 py-3 text-sm">
                                        <p className="flex justify-between border-b border-dashed border-line pb-2 text-ink-2">
                                             <span>{copy.subtotal}</span>
                                             <span className="tabular">{total}</span>
                                        </p>
                                        <p className="flex justify-between font-semibold text-ink">
                                             <span>{copy.total}</span>
                                             <span className="tabular text-lg">{total}</span>
                                        </p>
                                   </div>
                              )}

                              <div className="space-y-2 p-4">
                                   <button
                                        type="submit"
                                        className={cn(
                                             ABA_BUTTON,
                                             filled ? ABA_BUTTON_READY : ABA_BUTTON_WAIT,
                                        )}
                                   >
                                        {submitLabel}
                                   </button>
                                   <p className="text-xs text-ink-3">{copy.hint}</p>
                              </div>
                         </form>
                    ) : (
                         <form
                              noValidate
                              onSubmit={(e) => {
                                   e.preventDefault()
                                   confirm()
                              }}
                              className="space-y-4 p-4"
                         >
                              <p className="flex items-start gap-2 text-sm text-ink-2">
                                   <ShieldCheck
                                        aria-hidden
                                        className="mt-0.5 size-4 shrink-0 text-brand-700"
                                   />
                                   {interpolate(copy.otpNote, { last4: digits.slice(-4) })}
                              </p>
                              <Field
                                   id="test-card-otp"
                                   label={copy.otp}
                                   error={otpError ? copy.otpWrong : undefined}
                                   required
                              >
                                   <input
                                        id="test-card-otp"
                                        inputMode="numeric"
                                        autoComplete="one-time-code"
                                        maxLength={6}
                                        value={otp}
                                        onChange={(e) => {
                                             setOtp(cardDigits(e.target.value).slice(0, 6))
                                             setOtpError(false)
                                        }}
                                        aria-invalid={otpError}
                                        className={cn(inputClass, 'tracking-[0.4em]')}
                                   />
                              </Field>
                              <p className="text-xs text-ink-3">{copy.otpHint}</p>
                              <button
                                   type="submit"
                                   disabled={busy}
                                   className={cn(
                                        ABA_BUTTON,
                                        otp.length === 6 ? ABA_BUTTON_READY : ABA_BUTTON_WAIT,
                                   )}
                              >
                                   {copy.confirm}
                              </button>
                         </form>
                    )}
               </div>
          </div>
     )
}

/** The payment's time left (ABA's window counts down) */
function TimeLeft({ expiresAt }: { expiresAt: string }) {
     const left = useCountdown(expiresAt)
     return <span className="tabular text-sm text-ink-2">{mmss(left)}</span>
}
