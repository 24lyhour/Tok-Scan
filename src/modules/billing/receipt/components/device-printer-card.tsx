'use client'

import { Printer } from 'lucide-react'

import { useTranslations } from '@/i18n/client'
import { Toggle } from '@/shared/components/form'

import { setDevicePrints, useDevicePrints } from '@/shared/lib/print/device-printer'
import { printTestPage } from './print-controls'

/**
 * "Print on this device" and **Print a test page** (decided 2026-12-17): on Settings → Printer &
 * offline and behind the POS's Printer button, so a cashier sets it on the device itself. Saved
 * on the device the moment it is flipped (no Save button).
 */
export function DevicePrinterControls() {
     const copy = useTranslations('billing').m.printer
     const on = useDevicePrints()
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
               <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
                    <button
                         type="button"
                         onClick={printTestPage}
                         className="inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-white px-3 text-sm font-semibold text-ink hover:bg-paper"
                    >
                         <Printer aria-hidden className="size-4" />
                         {copy.test}
                    </button>
                    <p className="min-w-0 flex-1 text-xs text-ink-3">{copy.testHelp}</p>
               </div>
          </div>
     )
}
