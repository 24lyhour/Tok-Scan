'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useTransition } from 'react'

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
 *
 * One refresh at a time: a new one never starts while the last is still loading (a heavy page like
 * the POS takes seconds), and coming back to the tab only refreshes if the last one is old. A
 * refresh started on top of another cuts it off mid-stream ("The destination stream errored while
 * writing data" on the server).
 */
export function LiveRefresh({ seconds = 10 }: { seconds?: number }) {
     const router = useRouter()
     const [refreshing, startTransition] = useTransition()
     // Read inside the timer (which is set up once): the latest values, not the first render's
     const loading = useRef(false)
     useEffect(() => {
          loading.current = refreshing
     }, [refreshing])
     const lastAt = useRef(0)
     useEffect(() => {
          const tick = () => {
               if (document.visibilityState !== 'visible' || busy() || loading.current) return
               // No internet: the refresh can't reach the server, and a failed one breaks the page
               // ("This page couldn't load"); it starts again once the internet is back
               if (!navigator.onLine) return
               // Back on the tab right after a refresh: nothing new to fetch yet
               if (Date.now() - lastAt.current < (seconds * 1000) / 2) return
               lastAt.current = Date.now()
               startTransition(() => router.refresh())
          }
          const id = setInterval(tick, seconds * 1000)
          document.addEventListener('visibilitychange', tick)
          return () => {
               clearInterval(id)
               document.removeEventListener('visibilitychange', tick)
          }
     }, [router, seconds])
     return null
}
