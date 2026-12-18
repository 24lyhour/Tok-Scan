'use client'

import { Printer } from 'lucide-react'

import { useTranslations } from '@/i18n/client'
import { ChoiceChips, Toggle } from '@/shared/components/form'
import { toast } from '@/shared/components/toast'
import { interpolate } from '@/shared/i18n/format'
import {
     PAPER_WIDTHS,
     setDeviceKitchenPrints,
     setDevicePaper,
     setDevicePrints,
     useDeviceKitchenPrints,
     useDevicePaper,
     useDevicePrints,
} from '@/shared/lib/print/device-printer'
import { printTestPage } from './print-controls'

/** "{width} mm", with this device's paper width (the test page's paper line) */
export function PaperWidthText({ template }: { template: string }) {
     return <>{interpolate(template, { width: useDevicePaper() })}</>
}

/**
 * "Print on this device" and, under it, **Kitchen tickets here** (off on the counter when the
 * kitchen prints its own), **Paper width** (80 / 58 mm) and **Print a test page** (decided
 * 2026-12-17): on Settings → Printer, behind the POS's Printer button and on the offline
 * register, so a cashier sets it on the device itself. Saved on the device the moment it is
 * changed (no Save button).
 */
export function DevicePrinterControls({
     offline = false,
}: {
     /**
      * The offline register: no test page (it loads from the server), no kitchen switch (with no
      * internet the kitchen gets nothing, so the register prints its tickets anyway)
      */
     offline?: boolean
}) {
     const copy = useTranslations('billing').m.printer
     const on = useDevicePrints()
     const kitchen = useDeviceKitchenPrints()
     const paper = useDevicePaper()
     return (
          <div className="space-y-4">
               <div className="flex items-start justify-between gap-4">
                    <div>
                         <p className="text-sm font-medium text-ink">{copy.label}</p>
                         <p aria-live="polite" className="text-xs text-ink-3">
                              {on ? copy.on : copy.off}
                         </p>
                    </div>
                    <Toggle
                         name="devicePrinter"
                         checked={on}
                         onChange={setDevicePrints}
                         label={copy.label}
                    />
               </div>
               {on && !offline && (
                    <div className="flex items-start justify-between gap-4 border-t border-line pt-4">
                         <div>
                              <p className="text-sm font-medium text-ink">{copy.kitchen}</p>
                              <p aria-live="polite" className="text-xs text-ink-3">
                                   {kitchen ? copy.kitchenOn : copy.kitchenOff}
                              </p>
                         </div>
                         <Toggle
                              name="deviceKitchen"
                              checked={kitchen}
                              onChange={setDeviceKitchenPrints}
                              label={copy.kitchen}
                         />
                    </div>
               )}
               <div className="space-y-2 border-t border-line pt-4">
                    <p className="text-sm font-medium text-ink">{copy.paper}</p>
                    <ChoiceChips
                         id="device-paper"
                         name="devicePaper"
                         label={copy.paper}
                         value={paper}
                         onChange={setDevicePaper}
                         options={PAPER_WIDTHS.map((width) => ({
                              value: width,
                              label: interpolate(copy.paperMm, { width }),
                         }))}
                    />
                    <p className="text-xs text-ink-3">{copy.paperHelp}</p>
               </div>
               {!offline && (
                    <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
                         <button
                              type="button"
                              onClick={() => printTestPage(() => toast.error(copy.testFailed))}
                              className="inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-white px-3 text-sm font-semibold text-ink hover:bg-paper"
                         >
                              <Printer aria-hidden className="size-4" />
                              {copy.test}
                         </button>
                         <p className="min-w-0 flex-1 text-xs text-ink-3">{copy.testHelp}</p>
                    </div>
               )}
          </div>
     )
}
