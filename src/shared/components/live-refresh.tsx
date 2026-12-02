'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

/**
 * Re-reads the page from the server every `seconds` (guide: "auto-refresh 10s") while the tab is
 * visible — new orders and status changes appear without a reload. Renders nothing.
 */
export function LiveRefresh({ seconds = 10 }: { seconds?: number }) {
     const router = useRouter()
     useEffect(() => {
          const tick = () => document.visibilityState === 'visible' && router.refresh()
          const id = setInterval(tick, seconds * 1000)
          document.addEventListener('visibilitychange', tick)
          return () => {
               clearInterval(id)
               document.removeEventListener('visibilitychange', tick)
          }
     }, [router, seconds])
     return null
}
