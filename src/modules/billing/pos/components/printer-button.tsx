'use client'

import { Printer } from 'lucide-react'
import { useState } from 'react'

import { useTranslations } from '@/i18n/client'
import { ModalBody, TokScanModal } from '@/shared/components/tok-scan-modal'

import { DevicePrinterControls } from '../../receipt/components/device-printer-card'

/**
 * The POS's **Printer** tool (decided 2026-12-17): "Print on this device", Paper width and Print a
 * test page, for the cashier on the device itself (staff can't open Settings). Also on the
 * offline register.
 */
export function PrinterButton({
     className,
     labelClassName,
     offline,
}: {
     className: string
     /** On the offline register (no test page, no kitchen switch) */
     offline?: boolean
     /** The name beside the icon (icons alone when short of room) */
     labelClassName?: string
}) {
     const copy = useTranslations('billing').m.printer
     const [open, setOpen] = useState(false)
     return (
          <>
               <button
                    type="button"
                    onClick={() => setOpen(true)}
                    title={copy.button}
                    className={className}
               >
                    <Printer aria-hidden className="size-4" />
                    <span className={labelClassName}>{copy.button}</span>
               </button>
               {open && (
                    <TokScanModal
                         title={copy.title}
                         placement="center"
                         size="sm"
                         isOpen
                         onOpenChange={setOpen}
                    >
                         <ModalBody className="space-y-4 pb-5">
                              <p className="text-sm text-ink-3">{copy.note}</p>
                              <DevicePrinterControls offline={offline} />
                              <button
                                   type="button"
                                   autoFocus
                                   onClick={() => setOpen(false)}
                                   className="h-11 w-full rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white hover:bg-brand-800"
                              >
                                   {copy.close}
                              </button>
                         </ModalBody>
                    </TokScanModal>
               )}
          </>
     )
}
