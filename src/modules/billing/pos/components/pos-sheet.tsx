'use client'

import type { ReactNode } from 'react'
import { useRouter } from 'next/navigation'

import { ModalBody, TokScanModal } from '@/shared/components/tok-scan-modal'

/**
 * A panel from the right over the POS, open while the address says so — the cash drawer
 * (`panel=drawer`: its cards, Pay in / out, Close) or the Dining / Takeaway list. The register
 * stays where it was; closing goes back to the same ticket. Its content is drawn on the server.
 */
export function PosSheet({
     open,
     title,
     closeHref,
     children,
}: {
     open: boolean
     title: string
     /** The POS address without the panel (the same ticket) */
     closeHref: string
     children: ReactNode
}) {
     const router = useRouter()
     return (
          <TokScanModal
               title={title}
               placement="right"
               size="md"
               isOpen={open}
               onOpenChange={(isOpen) => {
                    if (!isOpen) router.replace(closeHref, { scroll: false })
               }}
          >
               <ModalBody className="space-y-5 pb-6">{children}</ModalBody>
          </TokScanModal>
     )
}
