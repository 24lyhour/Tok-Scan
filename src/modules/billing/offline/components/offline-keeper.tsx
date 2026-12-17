'use client'

import { CircleAlert, CloudUpload, WifiOff } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'

import { useTranslations } from '@/i18n/client'
import { toast } from '@/shared/components/toast'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formatMoney, interpolate, plural } from '@/shared/i18n/format'

import {
     type OfflineSendProblem,
     type OfflineSnapshot,
     offlineSaleInput,
     offlineTabInput,
} from '../../logic/offline-sale'
import { sendOfflineSale, sendOfflineTab } from '../actions'
import {
     readSales,
     readTabs,
     saveSnapshot,
     updateSale,
     updateTab,
     useOfflineQueue,
     waitingCount,
} from '../store'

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

/** The same for everything waiting: no use trying the others now */
const stopsAll = (problem: OfflineSendProblem) =>
     problem === 'drawerClosed' || problem === 'wrongBranch' || problem === 'signedOut'

/**
 * On the POS (online): keeps this device ready to sell with no internet (decided 2026-12-16) —
 * saves the menu, taxes, drawer, tables and their bills (`snapshot`) each time the POS loads —
 * and sends what was sold offline, one by one, as soon as the internet is back (again every 30 s
 * while some wait): the sales, then the tables (oldest first: a table's earlier guests before the
 * next). Shows how many wait and why one can't be sent; a table whose bill changed online is
 * named, to charge it on the POS by hand (Done takes it off); with no internet, "Sell offline".
 */
export function OfflineKeeper({ snapshot }: { snapshot: OfflineSnapshot | null }) {
     const { m, locale } = useTranslations('billing')
     const copy = m.offline
     const router = useRouter()
     const queue = useOfflineQueue()
     const online = useSyncExternalStore(
          subscribeOnline,
          () => navigator.onLine,
          () => true,
     )
     const [sending, setSending] = useState(false)
     const busy = useRef(false)

     useEffect(() => {
          if (snapshot) void saveSnapshot(snapshot)
     }, [snapshot])

     const sendAll = useCallback(async () => {
          if (busy.current || !navigator.onLine) return
          busy.current = true
          const [sales, tabs] = await Promise.all([
               readSales().catch(() => []),
               readTabs().catch(() => []),
          ])
          // Settled by hand on the POS (Done): never sent again
          const toSend = tabs.filter((t) => t.problem !== 'billChanged')
          if (!sales.length && !toSend.length) {
               busy.current = false
               return
          }
          setSending(true)
          let sent = 0
          try {
               let stopped = false
               for (const sale of sales) {
                    const result = await sendOfflineSale(offlineSaleInput(sale))
                    if (result.ok) {
                         await updateSale(sale.id, { sent: true })
                         sent++
                    } else {
                         await updateSale(sale.id, { problem: result.problem })
                         if (stopsAll(result.problem)) {
                              stopped = true
                              break
                         }
                    }
               }
               // A table not sent: its later guests wait (they'd join the earlier guests' bill)
               const held = new Set<number>()
               for (const tab of stopped ? [] : toSend) {
                    if (held.has(tab.table.id)) continue
                    const result = await sendOfflineTab(offlineTabInput(tab))
                    if (result.ok) {
                         await updateTab(tab.id, { sent: true })
                         sent++
                    } else {
                         await updateTab(tab.id, { problem: result.problem })
                         if (stopsAll(result.problem)) break
                         if (result.problem !== 'billChanged') held.add(tab.table.id)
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

     const changed = queue.tabs.filter((t) => t.problem === 'billChanged')
     const waiting = waitingCount(queue) - changed.length
     if (online && waitingCount(queue) === 0) return null
     const problem = [...queue.sales, ...queue.tabs].find(
          (s) => s.problem && s.problem !== 'billChanged',
     )?.problem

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
                    {waiting > 0 && (
                         <span className="block">
                              {plural(locale, waiting, copy.waiting)}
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
               {online &&
                    changed.map((tab) => (
                         <div
                              key={tab.id}
                              data-testid="offline-bill-changed"
                              className="flex w-full flex-wrap items-center gap-3 border-t border-saffron-500/40 pt-2"
                         >
                              <CircleAlert aria-hidden className="size-4 shrink-0 text-error" />
                              <span className="min-w-0 flex-1">
                                   {interpolate(copy.billChanged, {
                                        table: interpolate(m.desk.table, {
                                             label: tab.table.label,
                                        }),
                                        amount: formatMoney(tab.paid?.total ?? 0, 'USD', {
                                             cents: true,
                                        }),
                                   })}
                              </span>
                              <button
                                   type="button"
                                   onClick={() => void updateTab(tab.id, { sent: true })}
                                   className="h-9 shrink-0 rounded-xl border border-line bg-white px-3 font-semibold text-ink hover:bg-paper"
                              >
                                   {copy.done}
                              </button>
                         </div>
                    ))}
          </div>
     )
}
