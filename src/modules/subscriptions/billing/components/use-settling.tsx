'use client'

import { useTransition } from 'react'

import { useTranslations } from '@/i18n/client'
import { usePaymentStatus } from '@/shared/components/payment'
import { toast } from '@/shared/components/toast'

import { checkPlanPayment, simulatePlanPayment } from '../actions'
import { BTN_GHOST } from './ui'

/** How often a waiting window asks ABA (its callback may answer first) */
const POLL_MS = 4000

/**
 * A payment window waiting for ABA: asks every few seconds whether the invoice is paid (then
 * "Paid — thank you!" and `onDone`). Local fake bank: `simulate` answers in the bank's place —
 * `buttons` are its "Simulate payment / decline" for the QR.
 */
export function useSettling(
     invoiceId: number,
     key: string,
     onDone: () => void,
     /** The caller shows its own "Success" — no toast */
     quiet = false,
) {
     const { m } = useTranslations('subscriptions')
     const copy = m.pay
     const [simulating, startSimulate] = useTransition()

     const settled = (status: 'paid' | 'unpaid' | 'void') => {
          if (status === 'unpaid') return false
          if (status === 'paid' && !quiet) toast.success(copy.paid)
          onDone()
          return true
     }

     usePaymentStatus(
          async () => {
               const result = await checkPlanPayment(invoiceId)
               return result.ok ? settled(result.status) : false
          },
          { key, everyMs: POLL_MS },
     )

     const simulate = (
          outcome: 'approved' | 'declined',
          testCard?: { type: string; last4: string },
     ) =>
          startSimulate(async () => {
               const result = await simulatePlanPayment(invoiceId, outcome, testCard)
               if (!result.ok) toast.error(m.errors[result.error])
               else if (outcome === 'declined') toast.error(copy.declined)
               else settled(result.status)
          })

     const buttons = (
          <div className="grid grid-cols-2 gap-2">
               <button
                    type="button"
                    disabled={simulating}
                    onClick={() => simulate('approved')}
                    className={BTN_GHOST}
               >
                    {copy.simulate}
               </button>
               <button
                    type="button"
                    disabled={simulating}
                    onClick={() => simulate('declined')}
                    className={BTN_GHOST}
               >
                    {copy.decline}
               </button>
          </div>
     )
     return { simulate, simulating, buttons }
}
