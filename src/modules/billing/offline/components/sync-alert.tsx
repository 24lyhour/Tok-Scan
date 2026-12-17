'use client'

import { CircleAlert, CloudUpload } from 'lucide-react'

import { useTranslations } from '@/i18n/client'
import { ModalBody, TokScanModal } from '@/shared/components/tok-scan-modal'
import { plural } from '@/shared/i18n/format'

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

/**
 * Settings → POS → auto send off (decided 2026-12-17): the internet is back and offline sales
 * wait. **Send now** sends them (in the order they happened); **Later** leaves them waiting (Send
 * now stays on the POS and My shift) and asks again the next time the internet comes back.
 */
export function SyncAsk({
     count,
     onSend,
     onLater,
}: {
     count: number
     onSend: () => void
     onLater: () => void
}) {
     const { m, locale } = useTranslations('billing')
     const copy = m.offline
     return (
          <TokScanModal
               title={copy.askTitle}
               placement="center"
               size="sm"
               isOpen
               onOpenChange={(open) => {
                    if (!open) onLater()
               }}
          >
               <ModalBody className="space-y-4 pb-5">
                    <p data-testid="sync-ask" className="flex items-start gap-3 text-ink">
                         <CloudUpload
                              aria-hidden
                              className="mt-0.5 size-5 shrink-0 text-brand-700"
                         />
                         <span>
                              <span className="block font-semibold">
                                   {plural(locale, count, copy.waiting)}
                              </span>
                              <span className="block text-sm text-ink-2">{copy.askBody}</span>
                         </span>
                    </p>
                    <div className="grid gap-2 sm:grid-cols-2">
                         <button
                              type="button"
                              onClick={onLater}
                              className="h-11 rounded-xl border border-line px-5 text-sm font-semibold text-ink hover:bg-paper"
                         >
                              {copy.later}
                         </button>
                         <button
                              type="button"
                              autoFocus
                              onClick={onSend}
                              className="h-11 rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white hover:bg-brand-800"
                         >
                              {copy.sendNow}
                         </button>
                    </div>
               </ModalBody>
          </TokScanModal>
     )
}
