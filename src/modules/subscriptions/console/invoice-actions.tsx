'use client'

import { Check } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTransition } from 'react'
import { Button } from 'react-aria-components'

import { useTranslations } from '@/i18n/client'
import { Field, inputClass } from '@/shared/components/form'
import { TokScanConfirmModal } from '@/shared/components/tok-scan-modal'
import { toast } from '@/shared/components/toast'
import { interpolate } from '@/shared/i18n/format'
import { usePersistedState } from '@/shared/lib/use-persisted-state'
import { cn } from '@/shared/lib/utils'

import { PLAN_INVOICE_LIMITS } from '../collections/plan-invoices/constants'
import { cancelInvoice, markInvoicePaid } from './actions'

const button =
     'flex h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-semibold transition-colors duration-120 disabled:cursor-not-allowed disabled:opacity-60'
const ghost = cn(button, 'border border-line bg-white text-ink hover:bg-paper')

/**
 * The console's buttons for an invoice waiting for payment: Mark paid (the bank transfer arrived;
 * its reference is asked for, and kept while typing until saved) and Cancel invoice.
 */
export function InvoiceActions({
     invoice,
}: {
     invoice: { id: number; number: string; amount: string }
}) {
     const { m } = useTranslations('subscriptions')
     const copy = m.console
     const router = useRouter()
     const [reference, setReference, clearReference] = usePersistedState(
          `tok-scan:plan-reference:${invoice.id}`,
          '',
     )
     const [pending, start] = useTransition()

     const mark = (close: () => void) =>
          start(async () => {
               const result = await markInvoicePaid({ invoice: invoice.id, reference })
               if (result.ok) {
                    clearReference()
                    close()
                    toast.success(result.via === 'aba' ? copy.paidByAba : copy.marked)
               } else {
                    toast.error(m.errors[result.error])
                    if (result.error === 'notUnpaid') close()
               }
               router.refresh()
          })

     const cancel = (close: () => void) =>
          start(async () => {
               const result = await cancelInvoice(invoice.id)
               close()
               if (result.ok) toast.success(copy.cancelled)
               else toast.error(m.errors[result.error])
               router.refresh()
          })

     return (
          <div className="grid grid-cols-2 gap-2">
               <TokScanConfirmModal
                    title={interpolate(copy.cancelTitle, { number: invoice.number })}
                    description={copy.cancelBody}
                    trigger={<Button className={ghost}>{copy.cancel}</Button>}
                    actions={(close) => (
                         <>
                              <button type="button" onClick={close} className={ghost}>
                                   {copy.keep}
                              </button>
                              <button
                                   type="button"
                                   disabled={pending}
                                   onClick={() => cancel(close)}
                                   className={cn(button, 'bg-error text-white hover:bg-error/90')}
                              >
                                   {copy.confirmCancel}
                              </button>
                         </>
                    )}
               />
               <TokScanConfirmModal
                    title={interpolate(copy.markTitle, { number: invoice.number })}
                    description={interpolate(copy.markBody, { amount: invoice.amount })}
                    trigger={
                         <Button
                              className={cn(button, 'bg-brand-700 text-white hover:bg-brand-800')}
                         >
                              <Check aria-hidden className="size-4" />
                              {copy.markPaid}
                         </Button>
                    }
                    body={
                         <Field
                              id="plan-reference"
                              label={copy.reference}
                              hint={copy.referenceHint}
                         >
                              <input
                                   id="plan-reference"
                                   value={reference}
                                   onChange={(e) => setReference(e.target.value)}
                                   maxLength={PLAN_INVOICE_LIMITS.reference}
                                   autoComplete="off"
                                   aria-describedby="plan-reference-hint"
                                   className={inputClass}
                              />
                         </Field>
                    }
                    actions={(close) => (
                         <>
                              <button type="button" onClick={close} className={ghost}>
                                   {copy.keep}
                              </button>
                              <button
                                   type="button"
                                   disabled={pending}
                                   onClick={() => mark(close)}
                                   className={cn(
                                        button,
                                        'bg-brand-700 text-white hover:bg-brand-800',
                                   )}
                              >
                                   {copy.confirmMark}
                              </button>
                         </>
                    )}
               />
          </div>
     )
}
