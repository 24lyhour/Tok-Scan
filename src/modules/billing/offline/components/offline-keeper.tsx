'use client'

import { CircleAlert, CloudUpload, WifiOff } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useState, useSyncExternalStore } from 'react'

import { useTranslations } from '@/i18n/client'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formatMoney, interpolate, plural } from '@/shared/i18n/format'

import type { OfflineSnapshot } from '../../logic/offline-sale'
import { readSnapshot, saveSnapshot, updateTab, useOfflineQueue, waitingCount } from '../store'
import { SyncAlert, SyncAsk } from './sync-alert'
import { useOfflineSync } from './use-offline-sync'

function subscribeOnline(onChange: () => void) {
     window.addEventListener('online', onChange)
     window.addEventListener('offline', onChange)
     return () => {
          window.removeEventListener('online', onChange)
          window.removeEventListener('offline', onChange)
     }
}

/**
 * On the POS and My shift (online): keeps this device ready to sell with no internet (decided
 * 2026-12-16) — the POS saves the menu, taxes, drawer, tables and their bills, My shift
 * (`snapshot`) each time it loads — and sends what was done offline by itself as soon as the
 * internet is back (`useOfflineSync`: in the order it happened, a popup while sending). Shows how
 * many wait and why one can't be sent; a table whose bill changed online is named, to charge it
 * on the POS by hand (Done takes it off); with no internet, "Sell offline". Settings → Offline →
 * send off (`autoSync`; on My shift: the one saved on this device): a popup asks instead.
 */
export function OfflineKeeper({
     snapshot,
     autoSync,
}: {
     snapshot: OfflineSnapshot | null
     /** Settings → Offline: send by themselves (undefined: as saved on this device) */
     autoSync?: boolean
}) {
     const { m, locale } = useTranslations('billing')
     const copy = m.offline
     const router = useRouter()
     const queue = useOfflineQueue()
     const online = useSyncExternalStore(
          subscribeOnline,
          () => navigator.onLine,
          () => true,
     )
     // My shift: the setting saved with the POS's snapshot on this device (none saved: on)
     const [saved, setSaved] = useState<boolean | null>(null)
     useEffect(() => {
          if (autoSync !== undefined) return
          void readSnapshot()
               .catch(() => null)
               .then((s) => setSaved(s?.autoSync !== false))
     }, [autoSync])
     const { sendAll, sending, alert, closeAlert, ask, sendAsked, closeAsk } = useOfflineSync({
          onSent: router.refresh,
          auto: autoSync ?? saved,
     })

     useEffect(() => {
          if (snapshot) void saveSnapshot(snapshot)
     }, [snapshot])

     // The POS (it has a snapshot) when the internet drops: straight to the offline POS, like other
     // POS apps — no tap on Pay / Send that can't reach the server. Only with the service worker
     // on (it serves the saved offline POS); else the "Sell offline" note below stays
     const onPos = snapshot !== null
     useEffect(() => {
          if (!onPos) return
          const toOffline = () => {
               if (navigator.serviceWorker?.controller) {
                    window.location.assign(APP_ROUTES.posOffline)
               }
          }
          window.addEventListener('offline', toOffline)
          return () => window.removeEventListener('offline', toOffline)
     }, [onPos])

     const changed = queue.tabs.filter((t) => t.problem === 'billChanged')
     const waiting = waitingCount(queue) - changed.length
     const syncAlert = (
          <>
               {alert && <SyncAlert problem={alert} onClose={closeAlert} />}
               {ask !== null && !alert && (
                    <SyncAsk count={ask} onSend={sendAsked} onLater={closeAsk} />
               )}
          </>
     )
     if (online && waitingCount(queue) === 0) return syncAlert
     const problem = [...queue.shift, ...queue.moves, ...queue.sales, ...queue.tabs].find(
          (s) => s.problem && s.problem !== 'billChanged',
     )?.problem

     return (
          <>
               {syncAlert}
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
                                   <CircleAlert
                                        aria-hidden
                                        className="size-4 shrink-0 text-error"
                                   />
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
          </>
     )
}
