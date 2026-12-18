'use client'

import { Wallet } from 'lucide-react'
import { type ReactNode, useState } from 'react'

import { useTranslations } from '@/i18n/client'
import { ModalBody, TokScanModal } from '@/shared/components/tok-scan-modal'

import { SECONDARY } from '../../drawer/components/drawer-ui'

/**
 * "Your cash drawer is closed" when the POS opens (decided 2026-12-17): the cashier opens it
 * first — the cash already inside counted — so every cash payment goes into it and the count at
 * the end of the shift is right. **Open drawer** (`openButton`) opens the usual form; once the
 * drawer is open the POS stops rendering this. **Not now** (card and QR only) closes it until the
 * POS is opened again: it stays mounted while the cashier moves between tables, sales and panels,
 * so it doesn't come back after each sale. Cash stays blocked meanwhile (the payment window says so).
 * Never over another window (`blocked`: payment, Paid, a side panel). Only when the POS opens
 * with the drawer closed: not when the cashier closes it later (the end of the shift) — it stays
 * mounted whether the drawer is open or not, so it knows.
 */
export function OpenDrawerPrompt({
     closed,
     openButton,
     blocked,
}: {
     /** The cashier's drawer is closed */
     closed: boolean
     openButton: ReactNode
     /** Another window is open on the POS: wait until it closes */
     blocked: boolean
}) {
     const copy = useTranslations('billing').m.drawer
     const [dismissed, setDismissed] = useState(false)
     // Seen open on this page: closed later is the end of a shift, not a POS just opened
     const [seenOpen, setSeenOpen] = useState(!closed)
     if (!closed && !seenOpen) setSeenOpen(true)
     if (!closed || seenOpen || dismissed || blocked) return null
     return (
          <TokScanModal
               title={copy.closedTitle}
               placement="center"
               size="sm"
               isOpen
               onOpenChange={(open) => {
                    if (!open) setDismissed(true)
               }}
          >
               <ModalBody className="space-y-4 pb-5">
                    <div data-testid="open-drawer-prompt" className="flex items-start gap-3">
                         <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-saffron-50 text-ink">
                              <Wallet aria-hidden className="size-5" />
                         </span>
                         <p className="text-sm text-ink-2">{copy.promptBody}</p>
                    </div>
                    <div className="space-y-2">
                         {openButton}
                         <button
                              type="button"
                              onClick={() => setDismissed(true)}
                              className={`${SECONDARY} w-full`}
                         >
                              {copy.promptLater}
                         </button>
                    </div>
               </ModalBody>
          </TokScanModal>
     )
}
