'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

/**
 * Someone is busy on the page: a dialog is open (payment, pay in / out, close drawer…) or they are
 * typing. A refresh then could lose what they are doing; it waits for the next tick.
 */
function busy() {
     if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return true
     const el = document.activeElement
     return (
          el instanceof HTMLInputElement ||
          el instanceof HTMLTextAreaElement ||
          el instanceof HTMLSelectElement ||
          (el instanceof HTMLElement && el.isContentEditable)
     )
}

/**
 * Re-reads the page from the server every `seconds` (guide: "auto-refresh 10s") while the tab is
 * visible and nobody is busy on it (a dialog open, typing) — new orders and status changes appear
 * without a reload. Renders nothing.
 */
export function LiveRefresh({ seconds = 10 }: { seconds?: number }) {
     const router = useRouter()
     useEffect(() => {
          const tick = () => document.visibilityState === 'visible' && !busy() && router.refresh()
          const id = setInterval(tick, seconds * 1000)
          document.addEventListener('visibilitychange', tick)
          return () => {
               clearInterval(id)
               document.removeEventListener('visibilitychange', tick)
          }
     }, [router, seconds])
     return null
}
