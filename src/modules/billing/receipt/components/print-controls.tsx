'use client'

import { useEffect } from 'react'

/** Opened by "Print receipt" (`?print=1`): print at once, then close the tab it opened */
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
