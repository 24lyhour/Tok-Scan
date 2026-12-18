'use client'

import { TriangleAlert, WifiOff } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { startTransition, useCallback, useEffect, useSyncExternalStore } from 'react'

import { useTranslations } from '@/i18n/client'

function subscribe(onChange: () => void) {
     window.addEventListener('online', onChange)
     window.addEventListener('offline', onChange)
     return () => {
          window.removeEventListener('online', onChange)
          window.removeEventListener('offline', onChange)
     }
}

/**
 * The app pages' error page (src/app/(frontend)/(app)/error.tsx; decided 2026-12-18), in place of
 * Next's "This page couldn't load": the menu stays. Most often a button tapped with no internet
 * (its server call failed): "You're offline", and the page comes back by itself once the internet
 * is back. Anything else: "Something went wrong" with Try again.
 */
export function AppError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
     const { m } = useTranslations('common')
     const router = useRouter()
     const online = useSyncExternalStore(
          subscribe,
          () => navigator.onLine,
          () => true,
     )
     const retry = useCallback(() => {
          startTransition(() => {
               router.refresh()
               reset()
          })
     }, [router, reset])
     useEffect(() => {
          window.addEventListener('online', retry)
          return () => window.removeEventListener('online', retry)
     }, [retry])

     const Icon = online ? TriangleAlert : WifiOff
     return (
          <div
               role="alert"
               className="mx-auto flex max-w-md flex-col items-center py-16 text-center"
          >
               <Icon aria-hidden className="size-10 text-ink-3" />
               <h1 className="mt-4 text-xl font-semibold text-ink">
                    {online ? m.states.error : m.offline.title}
               </h1>
               {!online && <p className="mt-2 text-sm text-ink-2">{m.offline.body}</p>}
               <button
                    type="button"
                    onClick={retry}
                    className="mt-6 h-11 rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white hover:bg-brand-800"
               >
                    {m.offline.retry}
               </button>
          </div>
     )
}
