'use client'

import { Wifi, WifiOff } from 'lucide-react'
import { useEffect, useState, useSyncExternalStore } from 'react'

import { useTranslations } from '@/i18n/client'
import { cn } from '@/shared/lib/utils'

/** How long "Back online" stays after the internet comes back */
const BACK_ONLINE_MS = 3000

function subscribe(onChange: () => void) {
     window.addEventListener('online', onChange)
     window.addEventListener('offline', onChange)
     return () => {
          window.removeEventListener('online', onChange)
          window.removeEventListener('offline', onChange)
     }
}

/**
 * A small notice at the top of every screen when the internet drops on a page that is already
 * open ("You're offline …"), then "Back online" for a moment when it returns.
 * Opening a new page with no internet shows the offline page instead (public/sw.js).
 */
export function OfflineBar() {
     const { m } = useTranslations('common')
     const online = useSyncExternalStore(
          subscribe,
          () => navigator.onLine,
          () => true,
     )
     const [backOnline, setBackOnline] = useState(false)

     useEffect(() => {
          let timer: number | undefined
          const onOnline = () => {
               window.clearTimeout(timer)
               setBackOnline(true)
               timer = window.setTimeout(() => setBackOnline(false), BACK_ONLINE_MS)
          }
          const onOffline = () => {
               window.clearTimeout(timer)
               setBackOnline(false)
          }
          window.addEventListener('online', onOnline)
          window.addEventListener('offline', onOffline)
          return () => {
               window.clearTimeout(timer)
               window.removeEventListener('online', onOnline)
               window.removeEventListener('offline', onOffline)
          }
     }, [])

     if (online && !backOnline) return null
     const Icon = online ? Wifi : WifiOff
     return (
          <div
               role="status"
               data-testid="offline-bar"
               className={cn(
                    'pointer-events-none fixed top-3 left-1/2 z-[100] flex max-w-[calc(100%-1.5rem)] -translate-x-1/2 items-center gap-2 rounded-full px-4 py-2 text-sm font-medium shadow-popover',
                    online ? 'bg-success text-paper' : 'bg-ink text-paper',
               )}
          >
               <Icon className="size-4 shrink-0" aria-hidden />
               <span>{online ? m.offline.back : m.offline.bar}</span>
          </div>
     )
}
