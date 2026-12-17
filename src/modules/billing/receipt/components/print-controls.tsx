'use client'

import { useEffect } from 'react'

/**
 * Opened by "Print receipt" (`?print=1`): print at once, then close the tab it opened (in the
 * POS's hidden frame there is no tab to close)
 */
export function AutoPrint() {
     useEffect(() => {
          const done = () => {
               if (window.opener) window.close()
          }
          window.addEventListener('afterprint', done)
          // A moment for the fonts, so the first print isn't in a fallback font
          const timer = setTimeout(() => window.print(), 300)
          return () => {
               clearTimeout(timer)
               window.removeEventListener('afterprint', done)
          }
     }, [])
     return null
}

/** The receipt page's Print button (shared) */
export { PrintButton } from '@/shared/components/ui/print-button'

/** Open an invoice's receipt in a new tab and print it (after the payment, Paid today) */
export function openReceipt(href: string) {
     window.open(`${href}?print=1`, '_blank')
}

const FRAME_ID = 'tok-scan-receipt-print'

/**
 * Print an invoice's receipt from the page itself (Settings → POS → auto print, decided
 * 2026-12-17): the receipt loads in a hidden frame and prints there, so no new tab opens and no
 * popup blocker stops it (it runs with no tap). The frame of the last receipt is replaced.
 */
export function printReceipt(href: string) {
     document.getElementById(FRAME_ID)?.remove()
     const frame = document.createElement('iframe')
     frame.id = FRAME_ID
     frame.title = 'receipt'
     frame.tabIndex = -1
     frame.setAttribute('aria-hidden', 'true')
     // Off screen but laid out (a frame with display: none may print blank)
     frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0'
     frame.src = `${href}?print=1`
     document.body.appendChild(frame)
}
