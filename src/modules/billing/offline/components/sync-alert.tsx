'use client'

import { CircleAlert } from 'lucide-react'

import { useTranslations } from '@/i18n/client'
import { ModalBody, TokScanModal } from '@/shared/components/tok-scan-modal'

import type { OfflineSendProblem } from '../../logic/offline-sale'

/**
 * What was done offline couldn't all be sent and the cashier must do something: sign in again,
 * open the drawer, sign in at the other branch, or charge a table whose bill changed. Said once
 * (the sending tries again by itself every 30 s).
 */
export function SyncAlert({
     problem,
     onClose,
}: {
     problem: OfflineSendProblem
     onClose: () => void
}) {
     const { m } = useTranslations('billing')
     const copy = m.offline
     return (
          <TokScanModal
               title={copy.syncAlertTitle}
               placement="center"
               size="sm"
               isOpen
               onOpenChange={(open) => {
                    if (!open) onClose()
               }}
          >
               <ModalBody className="space-y-4 pb-5">
                    <p data-testid="sync-alert" className="flex items-start gap-3 text-ink">
                         <CircleAlert aria-hidden className="mt-0.5 size-5 shrink-0 text-error" />
                         <span>{copy.problems[problem]}</span>
                    </p>
                    <button
                         type="button"
                         autoFocus
                         onClick={onClose}
                         className="h-11 w-full rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white hover:bg-brand-800"
                    >
                         {copy.syncAlertOk}
                    </button>
               </ModalBody>
          </TokScanModal>
     )
}
