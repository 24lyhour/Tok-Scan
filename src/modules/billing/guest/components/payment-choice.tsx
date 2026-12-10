'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'

import { useTranslations } from '@/i18n/client'
import {
     type GuestPayMethod,
     guestPayOptions,
     isOnlinePayMethod,
     preloadAbaCheckout,
     type AbaWebCheckout,
     type StaffPayMethod,
} from '@/modules/payment-methods/rules'
import { PaymentMethodPicker } from '@/shared/components/payment'
import { toast } from '@/shared/components/toast'
import { interpolate } from '@/shared/i18n/format'

import { startOnlinePayment } from '../../online/actions'
import { type GuestRef, refOf, useAbaWindow } from '../../online/components/pay-online'
import { requestBill } from '../actions'

/**
 * The guest's payment method on their bill (guide S08, decided 2026-12-08), with the reusable
 * PaymentMethodPicker in ABA PayWay's style: ABA KHQR, Credit/Debit Card or Cash — those the owner
 * switched on — chosen, then started by the button under the list (Pay / Call staff). ABA KHQR
 * opens ABA's own checkout window (ABA's website guideline, decided 2026-12-10): ABA Mobile on a
 * phone, ABA's QR on a computer — open only once everything is served (or at once, paid first). Card / Cash call staff — they see "Bill requested · Card". `autoPay`: the guest already picked it at the
 * cart's checkout — it starts by itself.
 */
export function PaymentChoice({
     choices,
     amount,
     onlineReady,
     requested,
     autoPay,
     ...ref
}: GuestRef & {
     /** What this restaurant offers, in the guide's order */
     choices: GuestPayMethod[]
     /** What there is to pay, once it can be paid (null before) */
     amount: string | null
     /** ABA KHQR can start (everything served, or paid first) */
     onlineReady: boolean
     /** Already asked for: a staff member is coming for card / cash */
     requested: StaffPayMethod | null
     /** Picked at the checkout: start it at once */
     autoPay?: GuestPayMethod
}) {
     const { m } = useTranslations('billing')
     const copy = m.guest
     const router = useRouter()
     const openWindow = useAbaWindow()
     const [pending, startTransition] = useTransition()
     // ABA's window opens at once on Pay: its script is fetched while the guest chooses
     const offersAba = choices.some(isOnlinePayMethod)
     useEffect(() => {
          if (offersAba) preloadAbaCheckout()
     }, [offersAba])
     const options = guestPayOptions(
          choices,
          { names: copy.choiceNames, hints: copy.choiceHints, fastest: copy.fastest },
          onlineReady,
          // Already asked for: tapping it again would only call staff twice
          requested ? { [requested]: copy.requested } : {},
     ).map((o) => (o.id === requested ? { ...o, disabled: true } : o))
     // The row tapped (it spins while pending); the checkout's pick starts by itself
     const [picking, setPicking] = useState<GuestPayMethod | null>(autoPay ?? null)

     const pay = (method: GuestPayMethod) =>
          startTransition(async () => {
               const result = isOnlinePayMethod(method)
                    ? await startOnlinePayment({ ...refOf(ref), method })
                    : await requestBill({
                           org: ref.org,
                           table: ref.table,
                           key: ref.tableKey,
                           method,
                      })
               if (!result.ok) {
                    toast.error(m.errors[result.error])
                    return
               }
               // ABA KHQR: ABA's own window over the bill (ABA Mobile on a phone, its QR on a computer)
               const web = 'web' in result ? (result.web as AbaWebCheckout | null) : null
               if (web) await openWindow(web)
               router.replace(
                    `?${new URLSearchParams({ k: ref.tableKey, lang: ref.lang, v: result.link })}`,
               )
               router.refresh()
          })

     // Picked at the cart's checkout: once, on arrival
     const started = useRef(false)
     useEffect(() => {
          if (started.current || !autoPay || autoPay === requested) return
          if (!options.some((o) => o.id === autoPay && !o.disabled)) return
          started.current = true
          pay(autoPay)
          // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arrival
     }, [])

     if (options.length === 0) return null
     return (
          <PaymentMethodPicker
               title={copy.chooseTitle}
               amountLabel={copy.amountToPay}
               amount={amount}
               options={options}
               onPick={(method) => {
                    setPicking(method)
                    pay(method)
               }}
               // Choose, then "Pay $6.70" / "Call staff · pay in cash" starts it (decided 2026-12-10)
               confirmLabel={(method) =>
                    isOnlinePayMethod(method)
                         ? interpolate(copy.payNow, { amount: amount ?? '' }).trim()
                         : copy.callStaff[method]
               }
               picking={pending ? picking : null}
               note={
                    !onlineReady && choices.some(isOnlinePayMethod)
                         ? copy.onlineNotReady
                         : undefined
               }
               secured={choices.some(isOnlinePayMethod) ? copy.secured : undefined}
          />
     )
}
