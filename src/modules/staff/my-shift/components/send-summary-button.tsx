'use client'

import { Send } from 'lucide-react'
import { useTransition } from 'react'
import { Button } from 'react-aria-components'

import { useTranslations } from '@/i18n/client'
import { TokScanConfirmModal } from '@/shared/components/tok-scan-modal'
import { toast } from '@/shared/components/toast'

import { sendTodaysSalesAction } from '../actions'

/**
 * "Send today's sales to Telegram" (My shift, staff who take payments): confirmed first, then
 * today's sales so far go to the group that gets the daily summary, signed with their name.
 */
export function SendSummaryButton() {
     const { m } = useTranslations('staff')
     const common = useTranslations('common').m
     const copy = m.myShift
     const [pending, startTransition] = useTransition()

     const send = (close: () => void) =>
          startTransition(async () => {
               const result = await sendTodaysSalesAction()
               if (result.ok) toast.success(copy.summarySent)
               else toast.error(m.errors[result.error])
               close()
          })

     return (
          <TokScanConfirmModal
               title={copy.sendSummaryTitle}
               description={copy.sendSummaryBody}
               trigger={
                    <Button
                         data-testid="send-summary"
                         className="inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-line bg-white px-5 text-base font-semibold text-ink outline-none hover:bg-paper data-focus-visible:ring-3 data-focus-visible:ring-brand-300"
                    >
                         <Send aria-hidden className="size-5" />
                         {copy.sendSummary}
                    </Button>
               }
               actions={(close) => (
                    <>
                         <button
                              type="button"
                              onClick={close}
                              className="h-11 rounded-xl border border-line px-5 text-sm font-semibold text-ink hover:bg-paper"
                         >
                              {common.actions.cancel}
                         </button>
                         <button
                              type="button"
                              disabled={pending}
                              onClick={() => send(close)}
                              className="h-11 rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-60"
                         >
                              {copy.sendSummaryConfirm}
                         </button>
                    </>
               )}
          />
     )
}
