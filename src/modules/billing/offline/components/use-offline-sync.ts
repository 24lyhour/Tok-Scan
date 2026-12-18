'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import { useTranslations } from '@/i18n/client'
import { toast } from '@/shared/components/toast'
import { interpolate, plural } from '@/shared/i18n/format'

import {
     type OfflineCashMove,
     type OfflineSale,
     type OfflineSendProblem,
     type OfflineShiftEvent,
     type OfflineTab,
     offlineMoveInput,
     offlineSaleInput,
     offlineShiftInput,
     offlineTabInput,
     offlineTabTime,
} from '../../logic/offline-sale'
import { sendOfflineMove, sendOfflineSale, sendOfflineShift, sendOfflineTab } from '../actions'
import {
     readMoves,
     readSales,
     readShiftEvents,
     readTabs,
     updateMove,
     updateSale,
     updateShiftEvent,
     updateTab,
} from '../store'

/** Waiting things are tried again this often while the page is open */
const RETRY_MS = 30_000

/** The same for everything waiting: no use trying the others now */
const stopsAll = (problem: OfflineSendProblem) =>
     problem === 'drawerClosed' || problem === 'wrongBranch' || problem === 'signedOut'

/** One thing waiting, at the time it happened */
type Waiting =
     | { at: string; sale: OfflineSale }
     | { at: string; tab: OfflineTab }
     | { at: string; event: OfflineShiftEvent }
     | { at: string; move: OfflineCashMove }

/**
 * Everything waiting, in the order it happened (a clock in opens the drawer before the sales and
 * pay ins taken in it, a clock out closes it after them)
 */
function timeline(
     sales: readonly OfflineSale[],
     tabs: readonly OfflineTab[],
     events: readonly OfflineShiftEvent[],
     moves: readonly OfflineCashMove[],
): Waiting[] {
     return [
          ...events.map((event) => ({ at: event.at, event })),
          ...sales.map((sale) => ({ at: sale.at, sale })),
          ...tabs.map((tab) => ({ at: offlineTabTime(tab), tab })),
          ...moves.map((move) => ({ at: move.at, move })),
     ].sort((a, b) => a.at.localeCompare(b.at))
}

/** Everything waiting to be sent, in order (a table settled by hand, Done, never again) */
async function readWaiting(): Promise<Waiting[]> {
     const [sales, tabs, events, moves] = await Promise.all([
          readSales().catch(() => []),
          readTabs().catch(() => []),
          readShiftEvents().catch(() => []),
          readMoves().catch(() => []),
     ])
     return timeline(
          sales,
          tabs.filter((t) => t.problem !== 'billChanged'),
          events,
          moves,
     )
}

/** Sends one, and keeps the answer on the device: sent (off the list) or why not */
async function sendOne(item: Waiting): Promise<OfflineSendProblem | null> {
     if ('event' in item) {
          const result = await sendOfflineShift(offlineShiftInput(item.event))
          await updateShiftEvent(
               item.event.id,
               result.ok ? { sent: true } : { problem: result.problem },
          )
          return result.ok ? null : result.problem
     }
     if ('sale' in item) {
          const result = await sendOfflineSale(offlineSaleInput(item.sale))
          await updateSale(item.sale.id, result.ok ? { sent: true } : { problem: result.problem })
          return result.ok ? null : result.problem
     }
     if ('move' in item) {
          const result = await sendOfflineMove(offlineMoveInput(item.move))
          await updateMove(item.move.id, result.ok ? { sent: true } : { problem: result.problem })
          return result.ok ? null : result.problem
     }
     const result = await sendOfflineTab(offlineTabInput(item.tab))
     await updateTab(item.tab.id, result.ok ? { sent: true } : { problem: result.problem })
     return result.ok ? null : result.problem
}

/**
 * Sends what was done on the POS with no internet (decided 2026-12-17: by itself, on the POS, My
 * shift and the offline page): as soon as the internet is back, then every 30 s while some wait —
 * sales, tables, My shift taps and pay ins / outs in the order they happened, one by one. A shift
 * tap not sent stops the rest (what follows depends on it); something before not sent holds the
 * clock out back (it would close the drawer first); a table not sent holds its later guests.
 * A popup says it is sending, then how many were sent; when the cashier must do something (sign
 * in again, open the drawer, the other branch, a table's bill changed) `alert` says what, once.
 *
 * Settings → Offline → send off (`auto: false`, decided 2026-12-17): nothing is sent by itself;
 * when the page opens online or the internet comes back, `ask` says how many wait, for a popup
 * with Send now / Later. `auto: null`: the setting isn't known yet (read from the device), so
 * nothing happens until it is.
 */
export function useOfflineSync({
     onSent,
     auto = true,
}: { onSent?: () => void; auto?: boolean | null } = {}) {
     const { m, locale } = useTranslations('billing')
     const copy = m.offline
     const [sending, setSending] = useState(false)
     const [alert, setAlert] = useState<OfflineSendProblem | null>(null)
     // Auto send off: how many wait, to ask the cashier (null: not asking)
     const [ask, setAsk] = useState<number | null>(null)
     const busy = useRef(false)
     // Said once: the same problem again (every 30 s) isn't shown again
     const told = useRef<OfflineSendProblem | null>(null)

     // `quiet`: the 30 s retry — no "Sending…" popup (it came back every 30 s while one waited)
     const sendAll = useCallback(
          async (quiet = false) => {
               if (busy.current || !navigator.onLine) return
               busy.current = true
               const toSend = await readWaiting()
               if (!toSend.length) {
                    busy.current = false
                    return
               }
               setSending(true)
               // The popup's bar fills up as each one is answered
               const progress = quiet
                    ? null
                    : toast.info(interpolate(copy.syncing, { count: String(toSend.length) }), {
                           timeout: 0,
                           progress: 0,
                      })
               let done = 0
               const step = () => {
                    done++
                    if (progress) toast.progress(progress, done / toSend.length)
               }
               let sent = 0
               let problem: OfflineSendProblem | null = null
               try {
                    const held = new Set<number>()
                    let behind = false
                    for (const item of toSend) {
                         if ('event' in item && behind) break
                         if ('tab' in item && held.has(item.tab.table.id)) {
                              step()
                              continue
                         }
                         const failed = await sendOne(item)
                         step()
                         if (!failed) {
                              sent++
                              continue
                         }
                         if (failed === 'billChanged') {
                              problem ??= failed
                              continue
                         }
                         if ('event' in item || stopsAll(failed)) {
                              problem = failed
                              break
                         }
                         if ('tab' in item) held.add(item.tab.table.id)
                         behind = true
                    }
               } catch {
                    // No answer (the internet dropped again, or a new version): tried again later
               } finally {
                    // All sent: the full bar stays a moment, so the cashier sees it finish
                    if (progress && sent === toSend.length) {
                         await new Promise((r) => window.setTimeout(r, 600))
                    }
                    busy.current = false
                    setSending(false)
                    if (progress) toast.dismiss(progress)
               }
               if (sent > 0) {
                    toast.success(plural(locale, sent, copy.sent))
                    onSent?.()
               }
               if (problem && problem !== 'failed' && told.current !== problem) {
                    told.current = problem
                    setAlert(problem)
               }
               if (!problem) told.current = null
          },
          [copy.sent, copy.syncing, locale, onSent],
     )

     const askIfWaiting = useCallback(async () => {
          if (busy.current || !navigator.onLine) return
          const count = (await readWaiting()).length
          setAsk(count > 0 ? count : null)
     }, [])

     useEffect(() => {
          if (auto === null) return
          if (!auto) {
               const first = window.setTimeout(() => void askIfWaiting(), 0)
               window.addEventListener('online', askIfWaiting)
               return () => {
                    window.clearTimeout(first)
                    window.removeEventListener('online', askIfWaiting)
               }
          }
          // Right after the page shows (not while React is still rendering it)
          const first = window.setTimeout(() => void sendAll(), 0)
          const onOnline = () => void sendAll()
          window.addEventListener('online', onOnline)
          const timer = window.setInterval(() => void sendAll(true), RETRY_MS)
          return () => {
               window.clearTimeout(first)
               window.removeEventListener('online', onOnline)
               window.clearInterval(timer)
          }
     }, [auto, askIfWaiting, sendAll])

     return {
          sendAll,
          sending,
          alert,
          closeAlert: () => setAlert(null),
          ask,
          /** Send now from the popup: closes it and sends */
          sendAsked: () => {
               setAsk(null)
               void sendAll()
          },
          /** Later: not asked again until the internet comes back */
          closeAsk: () => setAsk(null),
     }
}
