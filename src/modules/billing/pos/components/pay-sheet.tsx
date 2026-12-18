'use client'

import { useRouter } from 'next/navigation'
import type { ReactNode } from 'react'

import { ModalBody, TokScanModal } from '@/shared/components/tok-scan-modal'
import { Note } from '@/shared/components/ui/note'

import type { CounterMethod } from '../../collections/payments/constants'
import { PaymentPanel } from '../../desk/components/payment-panel'
import { posHref } from '../href'

/**
 * "Charge" on the POS ticket (guide p.14 Take payment, decision #43): the payment over the
 * register — Cash (dollars and / or Riel, keypad, change in $ / ៛ / both) / KHQR / Card / Other. Open while the address
 * has `pay=1`; once paid, "Paid" with Print receipt, then a new sale (the next customer).
 */
export function PaySheet({
     open,
     title,
     sessionId,
     total,
     rate,
     drawerOpen,
     rielInDrawer,
     note,
     abaQr = null,
     methods,
     openDrawer,
}: {
     open: boolean
     /** "Take payment · Table T01" */
     title: string
     sessionId: number
     total: number
     rate: number
     drawerOpen: boolean
     /** Riel the drawer should hold (for change in Riel) */
     rielInDrawer: number
     /** No table: "Pay first: …" */
     note?: string
     /** ABA PayWay on: KHQR shows ABA's QR (who is paid; fake = local test) */
     abaQr?: { payee: string; fake: boolean } | null
     /** The methods switched on for the POS */
     methods: readonly CounterMethod[]
     /** Cash with the drawer closed: the Open drawer button, right in the payment */
     openDrawer?: ReactNode
}) {
     const router = useRouter()
     return (
          <TokScanModal
               title={title}
               placement="center"
               size="md"
               isOpen={open}
               onOpenChange={(isOpen) => {
                    if (!isOpen) router.replace(posHref({ visit: sessionId }), { scroll: false })
               }}
          >
               <ModalBody className="space-y-3 pb-5">
                    {note && <Note>{note}</Note>}
                    <PaymentPanel
                         key={`${sessionId}-${total}`}
                         sessionId={sessionId}
                         total={total}
                         rate={rate}
                         drawerOpen={drawerOpen}
                         rielInDrawer={rielInDrawer}
                         abaQr={abaQr}
                         methods={methods}
                         openDrawer={openDrawer}
                         onPaid={({ invoice }) =>
                              router.replace(posHref({ paid: invoice }), { scroll: false })
                         }
                    />
               </ModalBody>
          </TokScanModal>
     )
}
