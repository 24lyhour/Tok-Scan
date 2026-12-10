'use client'

import { useRouter } from 'next/navigation'
import { useTransition } from 'react'

import { useTranslations } from '@/i18n/client'
import { KhqrPayCard, usePaymentStatus } from '@/shared/components/payment'
import { toast } from '@/shared/components/toast'

import { cancelOnlinePayment, checkOnlinePayment, simulateOnlinePayment } from '../actions'

/** The table's QR link and this phone's bill link — what every online action needs */
export type GuestRef = { org: string; table: string; tableKey: string; lang: string; link?: string }

export const refOf = ({ org, table, tableKey, lang, link }: GuestRef) => ({
     org,
     table,
     key: tableKey,
     lang,
     v: link,
})

/** How often the waiting screen asks the bank (ABA's callback may answer first) */
const POLL_MS = 4000

/**
 * The guest's QR payment (guide S09) around the reusable KhqrPayCard: asks every few seconds
 * whether the bank confirmed — the page then shows Payment successful and the receipt. Change
 * method gives the QR up (after one last check with ABA). Local testing (fake ABA): Simulate
 * payment / decline.
 */
export function OnlineQrCard({
     restaurant,
     amount,
     qrSvg,
     deeplink,
     abaOriginalLink = null,
     pageUrl = null,
     expiresAt,
     fake = false,
     ...ref
}: GuestRef & {
     restaurant: string
     amount: string
     /** The KHQR code, drawn on the server */
     qrSvg: string
     deeplink: string | null
     /** Sandbox only: ABA's app link exactly as it came, as a second link to compare */
     abaOriginalLink?: string | null
     /** ABA's QR page: when ABA Mobile doesn't open, or the guest comes back without paying */
     pageUrl?: string | null
     expiresAt: string
     /** Local testing (fake ABA): show Simulate payment / decline */
     fake?: boolean
}) {
     const { m } = useTranslations('billing')
     const copy = m.guest
     const router = useRouter()
     const [changing, startChange] = useTransition()
     const [simulating, startSimulate] = useTransition()

     usePaymentStatus(
          async () => {
               const result = await checkOnlinePayment(refOf(ref))
               if (!result.ok || result.status === 'pending') return false
               if (result.status === 'failed') toast.error(copy.failed)
               router.refresh()
               return true
          },
          { key: expiresAt, everyMs: POLL_MS },
     )

     const simulate = (outcome: 'approved' | 'declined') =>
          startSimulate(async () => {
               const result = await simulateOnlinePayment(refOf(ref), outcome)
               if (!result.ok) toast.error(m.errors[result.error])
               else if (result.status === 'failed') toast.error(copy.failed)
               router.refresh()
          })

     const change = () =>
          startChange(async () => {
               const result = await cancelOnlinePayment(refOf(ref))
               if (!result.ok) toast.error(m.errors[result.error])
               router.refresh()
          })

     return (
          <KhqrPayCard
               payee={restaurant}
               amount={amount}
               qrSvg={qrSvg}
               expiresAt={expiresAt}
               deeplink={deeplink}
               altDeeplink={abaOriginalLink}
               pageUrl={pageUrl}
               copy={{
                    title: copy.scanTitle,
                    expiresIn: copy.expiresIn,
                    waiting: copy.waiting,
                    late: copy.lateCheck,
                    dontPayTwice: copy.dontPayTwice,
                    openApp: copy.openAba,
                    openPage: copy.openAbaPage,
                    appDidntOpen: copy.abaDidntOpen,
                    inAppBrowser: copy.inAppBrowser,
                    originalLink: copy.abaOriginalLink,
                    changeMethod: copy.changeMethod,
                    secured: copy.secured,
               }}
               onChangeMethod={change}
               changing={changing}
          >
               {fake && (
                    <div className="space-y-2 rounded-2xl border border-dashed border-saffron-500 bg-saffron-50 p-3">
                         <p className="text-center text-xs font-semibold text-ink">
                              {copy.fakeTitle}
                         </p>
                         <div className="grid grid-cols-2 gap-2">
                              <button
                                   type="button"
                                   disabled={simulating}
                                   onClick={() => simulate('approved')}
                                   className="h-10 rounded-xl bg-brand-700 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-60"
                              >
                                   {copy.fakePay}
                              </button>
                              <button
                                   type="button"
                                   disabled={simulating}
                                   onClick={() => simulate('declined')}
                                   className="h-10 rounded-xl border border-line bg-white text-sm font-semibold text-ink hover:bg-paper disabled:opacity-60"
                              >
                                   {copy.fakeDecline}
                              </button>
                         </div>
                    </div>
               )}
          </KhqrPayCard>
     )
}
