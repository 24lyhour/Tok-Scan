'use client'

import { useEffect } from 'react'

/**
 * On a page opened to print (`?print=1`: a receipt, a kitchen ticket, the test page): print at
 * once, then close the tab it opened (in a hidden print frame there is no tab to close). Its mark
 * (`data-auto-print`) tells the print frame this page will print; with none (nothing to print, or
 * sent elsewhere) the frame lets the next print go at once; on <html>: `data-print-called`, then
 * `data-printed` once printed.
 */
export function AutoPrint() {
     useEffect(() => {
          const done = () => {
               // Printed (or the print window closed): the print frame takes this as done
               document.documentElement.dataset.printed = '1'
               if (window.opener) window.close()
          }
          window.addEventListener('afterprint', done)
          // A moment for the fonts, so the first print isn't in a fallback font. Printed is told by
          // the browser's afterprint (on some, Android, print() returns before the print is made);
          // print() called is marked too, so the print frame doesn't wait long on a browser that
          // never says it printed
          const timer = setTimeout(() => {
               document.documentElement.dataset.printCalled = '1'
               window.print()
          }, 300)
          return () => {
               clearTimeout(timer)
               window.removeEventListener('afterprint', done)
          }
     }, [])
     return <span hidden data-auto-print="" />
}
