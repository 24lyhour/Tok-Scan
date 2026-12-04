'use client'

import { Printer } from 'lucide-react'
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

/** The receipt page's Print button */
export function PrintButton({ label }: { label: string }) {
     return (
          <button
               type="button"
               onClick={() => window.print()}
               className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800"
          >
               <Printer aria-hidden className="size-4" />
               {label}
          </button>
     )
}

/** Open an invoice's receipt in a new tab and print it (after the payment, Paid today) */
export function openReceipt(href: string) {
     window.open(`${href}?print=1`, '_blank')
}
