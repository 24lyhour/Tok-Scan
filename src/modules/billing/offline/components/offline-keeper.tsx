'use client'

import { CloudUpload, WifiOff } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'

import { useTranslations } from '@/i18n/client'
import { toast } from '@/shared/components/toast'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { plural } from '@/shared/i18n/format'

import { type OfflineSnapshot, offlineSaleInput } from '../../logic/offline-sale'
import { sendOfflineSale } from '../actions'
import { readSales, saveSnapshot, updateSale, useOfflineSales } from '../store'

/** Waiting sales are tried again this often while the POS is open */
const RETRY_MS = 30_000

function subscribeOnline(onChange: () => void) {
     window.addEventListener('online', onChange)
     window.addEventListener('offline', onChange)
     return () => {
          window.removeEventListener('online', onChange)
          window.removeEventListener('offline', onChange)
     }
}

/**
 * On the POS (online): keeps this device ready to sell with no internet (decided 2026-12-16) —
 * saves the menu, taxes and drawer (`snapshot`) each time the POS loads — and sends the sales
 * made offline, one by one, as soon as the internet is back (again every 30 s while some wait).
 * Shows how many wait and why one can't be sent; with no internet, "Sell offline".
 */
export function OfflineKeeper({ snapshot }: { snapshot: OfflineSnapshot | null }) {
     const { m, locale } = useTranslations('billing')
     const copy = m.offline
     const router = useRouter()
     const sales = useOfflineSales()
     const online = useSyncExternalStore(
          subscribeOnline,
          () => navigator.onLine,
          () => true,
     )
     const [sending, setSending] = useState(false)
     const busy = useRef(false)

     useEffect(() => {
          if (snapshot) saveSnapshot(snapshot)
     }, [snapshot])

     const sendAll = useCallback(async () => {
          if (busy.current || !navigator.onLine) return
          const waiting = readSales()
          if (!waiting.length) return
          busy.current = true
          setSending(true)
          let sent = 0
          try {
               for (const sale of waiting) {
                    const result = await sendOfflineSale(offlineSaleInput(sale))
                    if (result.ok) {
                         updateSale(sale.id, { sent: true })
                         sent++
                    } else {
                         updateSale(sale.id, { problem: result.problem })
                         // The same for every sale: no use trying the others now
                         if (result.problem !== 'failed') break
                    }
               }
          } catch {
               // No answer (the internet dropped again, or a new version): tried again later
          } finally {
               busy.current = false
               setSending(false)
          }
          if (sent > 0) {
               toast.success(plural(locale, sent, copy.sent))
               router.refresh()
          }
     }, [copy.sent, locale, router])

     useEffect(() => {
          // Right after the page shows (not while React is still rendering it)
          const first = window.setTimeout(() => void sendAll(), 0)
          window.addEventListener('online', sendAll)
          const timer = window.setInterval(() => void sendAll(), RETRY_MS)
          return () => {
               window.clearTimeout(first)
               window.removeEventListener('online', sendAll)
               window.clearInterval(timer)
          }
     }, [sendAll])

     if (online && sales.length === 0) return null
     const problem = sales.find((s) => s.problem)?.problem

     return (
          <div
               role="status"
               data-testid="offline-keeper"
               className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-saffron-500 bg-saffron-50 px-4 py-3 text-sm text-ink"
          >
               {online ? (
                    <CloudUpload aria-hidden className="size-4 shrink-0 text-ink-2" />
               ) : (
                    <WifiOff aria-hidden className="size-4 shrink-0 text-ink-2" />
               )}
               <span className="min-w-0 flex-1">
                    {!online && <span className="block font-semibold">{copy.offlineNow}</span>}
                    {sales.length > 0 && (
                         <span className="block">
                              {plural(locale, sales.length, copy.waiting)}
                              {online && problem && (
                                   <span className="block text-ink-2">
                                        {copy.problems[problem]}
                                   </span>
                              )}
                         </span>
                    )}
               </span>
               {online ? (
                    <button
                         type="button"
                         onClick={() => void sendAll()}
                         disabled={sending}
                         className="h-9 shrink-0 rounded-xl border border-line bg-white px-3 font-semibold text-ink hover:bg-paper disabled:opacity-50"
                    >
                         {copy.sendNow}
                    </button>
               ) : (
                    // A full page load: with no internet the service worker opens the offline POS
                    <a
                         href={APP_ROUTES.posOffline}
                         className="inline-flex h-9 shrink-0 items-center rounded-xl bg-brand-700 px-3 font-semibold text-white hover:bg-brand-800"
                    >
                         {copy.sellOffline}
                    </a>
               )}
          </div>
     )
}
