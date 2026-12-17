'use client'

import { useEffect } from 'react'

/**
 * On a page opened to print (`?print=1`: a receipt, a kitchen ticket, the test page): print at
 * once, then close the tab it opened (in a hidden print frame there is no tab to close)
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
