'use client'

import { APP_ROUTES } from '@/shared/config/app-routes'
import { printInFrame } from '@/shared/lib/print/print-frame'

/** Prints the page at once (`?print=1`) */
export { AutoPrint } from '@/shared/components/ui/auto-print'

/** The receipt page's Print button (shared) */
export { PrintButton } from '@/shared/components/ui/print-button'

/** Open an invoice's receipt in a new tab and print it (after the payment, Paid today) */
export function openReceipt(href: string) {
     window.open(`${href}?print=1`, '_blank')
}

/** An invoice's receipt, printed by itself after the payment (Settings → Printer → auto print) */
export function printReceipt(href: string) {
     printInFrame(`${href}?print=1`)
}

/** The printer test page (Settings → Printer, the POS's Printer button) */
export function printTestPage() {
     printInFrame(`${APP_ROUTES.receiptTest}?print=1`)
}
