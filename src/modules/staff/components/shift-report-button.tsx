'use client'

import { FileText } from 'lucide-react'
import { useState } from 'react'

import { useTranslations } from '@/i18n/client'
import type { PaymentMethod } from '@/modules/billing/rules'
import { ModalBody, TokScanModal } from '@/shared/components/tok-scan-modal'

import { type ReportShift, ShiftReportCard } from './shift-report-card'

/**
 * "View report" (decided 2026-12-04): one staff shift's end-of-shift report — the same card the
 * staff member sees on My shift, with Print — for the owner in Sales Reports → By staff.
 */
export function ShiftReportButton({
     staffName,
     shift,
     methods,
}: {
     staffName: string
     shift: ReportShift
     /** The payment methods' names (billing's texts) */
     methods: Record<PaymentMethod, string>
}) {
     const { m } = useTranslations('staff')
     const [open, setOpen] = useState(false)
     return (
          <>
               <button
                    type="button"
                    onClick={() => setOpen(true)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line px-2.5 text-xs font-semibold text-ink hover:bg-paper print:hidden"
               >
                    <FileText aria-hidden className="size-3.5" />
                    {m.report.view}
               </button>
               <TokScanModal
                    isOpen={open}
                    onOpenChange={setOpen}
                    title={staffName}
                    description={m.report.title}
               >
                    <ModalBody>
                         <ShiftReportCard staffName={staffName} shift={shift} methods={methods} />
                    </ModalBody>
               </TokScanModal>
          </>
     )
}
