'use client'

import { CircleAlert, CloudUpload, WifiOff } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'

import { useTranslations } from '@/i18n/client'
import { toast } from '@/shared/components/toast'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formatMoney, interpolate, plural } from '@/shared/i18n/format'

import {
     type OfflineSale,
     type OfflineSendProblem,
     type OfflineShiftEvent,
     type OfflineSnapshot,
     type OfflineTab,
     offlineSaleInput,
     offlineShiftInput,
     offlineTabInput,
     offlineTabTime,
} from '../../logic/offline-sale'
import { sendOfflineSale, sendOfflineShift, sendOfflineTab } from '../actions'
import {
     readSales,
     readShiftEvents,
     readTabs,
     saveSnapshot,
     updateSale,
     updateShiftEvent,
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

/** One thing waiting, at the time it happened */
type Waiting =
     | { at: string; sale: OfflineSale }
     | { at: string; tab: OfflineTab }
     | { at: string; event: OfflineShiftEvent }

/**
 * Everything waiting, in the order it happened (a clock in opens the drawer before the sales
 * taken in it, a clock out closes it after them)
 */
function timeline(
     sales: readonly OfflineSale[],
     tabs: readonly OfflineTab[],
     events: readonly OfflineShiftEvent[],
): Waiting[] {
     return [
          ...events.map((event) => ({ at: event.at, event })),
          ...sales.map((sale) => ({ at: sale.at, sale })),
          ...tabs.map((tab) => ({ at: offlineTabTime(tab), tab })),
     ].sort((a, b) => a.at.localeCompare(b.at))
}

/**
 * On the POS (online): keeps this device ready to sell with no internet (decided 2026-12-16) —
 * saves the menu, taxes, drawer, tables and their bills, My shift (`snapshot`) each time the POS
 * loads — and sends what was done offline, one by one, as soon as the internet is back (again
 * every 30 s while some wait): sales, tables and My shift taps in the order they happened (a
 * clock in before the sales in its drawer; a table's earlier guests before the next). A shift tap
 * not sent stops the rest (what follows depends on it). Shows how many wait and why one can't be
 * sent; a table whose bill changed online is named, to charge it on the POS by hand (Done takes
 * it off); with no internet, "Sell offline".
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
          const [sales, tabs, events] = await Promise.all([
               readSales().catch(() => []),
               readTabs().catch(() => []),
               readShiftEvents().catch(() => []),
          ])
          // Settled by hand on the POS (Done): never sent again
          const toSend = timeline(
               sales,
               tabs.filter((t) => t.problem !== 'billChanged'),
               events,
          )
          if (!toSend.length) {
               busy.current = false
               return
          }
          setSending(true)
          let sent = 0
          try {
               // A table not sent: its later guests wait (they'd join the earlier guests' bill)
               const held = new Set<number>()
               // Something before not sent: a clock out waits (it would close the drawer first)
               let behind = false
               for (const item of toSend) {
                    if ('event' in item) {
                         if (behind) break
                         const result = await sendOfflineShift(offlineShiftInput(item.event))
                         if (result.ok) {
                              await updateShiftEvent(item.event.id, { sent: true })
                              sent++
                              continue
                         }
                         await updateShiftEvent(item.event.id, { problem: result.problem })
                         break
                    }
                    if ('sale' in item) {
                         const result = await sendOfflineSale(offlineSaleInput(item.sale))
                         if (result.ok) {
                              await updateSale(item.sale.id, { sent: true })
                              sent++
                              continue
                         }
                         await updateSale(item.sale.id, { problem: result.problem })
                         if (stopsAll(result.problem)) break
                         behind = true
                         continue
                    }
                    const { tab } = item
                    if (held.has(tab.table.id)) continue
                    const result = await sendOfflineTab(offlineTabInput(tab))
                    if (result.ok) {
                         await updateTab(tab.id, { sent: true })
                         sent++
                    } else {
                         await updateTab(tab.id, { problem: result.problem })
                         if (stopsAll(result.problem)) break
                         if (result.problem !== 'billChanged') {
                              held.add(tab.table.id)
                              behind = true
                         }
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
     const problem = [...queue.shift, ...queue.sales, ...queue.tabs].find(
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
