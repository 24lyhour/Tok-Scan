'use client'

import { useEffect, useRef } from 'react'

import { useTranslations } from '@/i18n/client'
import { toast } from '@/shared/components/toast'
import { deviceKitchenPrints } from '@/shared/lib/print/device-printer'

import type { KitchenPrintItem } from '../../logic/kitchen'
import { kitchenToPrint } from '../actions'
import { printKitchenTickets } from './kitchen-ticket-button'

/** Orders printed (or being printed) on this device — shared by every tab on it */
const PRINTED_KEY = 'tok-scan:printer:kitchen-printed'
const KEEP = 500
/** Orders sent to the printer, not printed yet: id → when (a tab closed meanwhile: printed again) */
const PENDING_KEY = 'tok-scan:printer:kitchen-pending'
/** When a page on this device last watched for new orders (with the switch on) */
const WATCHED_KEY = 'tok-scan:printer:kitchen-watched'

/** Tries for one ticket that didn't print (no internet, signed out) before asking for a tap */
const TRIES = 3
const tries = new Map<number, number>()
/** A ticket sent to the printer this long ago and still not printed: its tab is gone, print again */
const STALE = 3 * 60_000
/**
 * When a page opens: what the kitchen got since this device last watched (at most 30 minutes
 * back) still prints — orders that came while it was offline or reloading. Never watched (or the
 * switch just turned on): the last 2 minutes only. Older is set aside, not printed.
 */
const BACKLOG = 30 * 60_000
const RECENT = 2 * 60_000
/** Its own look for new orders when the page hasn't refreshed this long (a dialog stops it) */
const POLL = 10_000
const QUIET = 15_000

function readJson<T>(key: string, fallback: T): T {
     try {
          const raw = localStorage.getItem(key)
          return raw ? (JSON.parse(raw) as T) : fallback
     } catch {
          return fallback
     }
}

function writeJson(key: string, value: unknown) {
     try {
          localStorage.setItem(key, JSON.stringify(value))
     } catch {
          // Storage full or blocked: at worst a ticket prints again
     }
}

function printedIds(): Set<number> {
     const saved = readJson<unknown>(PRINTED_KEY, [])
     return new Set(Array.isArray(saved) ? saved.filter((n) => typeof n === 'number') : [])
}

const savePrinted = (ids: Iterable<number>) => writeJson(PRINTED_KEY, [...ids].slice(-KEEP))
const markPrinted = (ids: readonly number[]) => savePrinted([...printedIds(), ...ids])

function unmark(ids: readonly number[]) {
     const printed = printedIds()
     ids.forEach((id) => printed.delete(id))
     savePrinted(printed)
}

const pending = () => readJson<Record<string, number>>(PENDING_KEY, {})

function setPending(ids: readonly number[], at: number | null) {
     const all = pending()
     ids.forEach((id) => {
          if (at === null) delete all[id]
          else all[id] = at
     })
     writeJson(PENDING_KEY, all)
}

/** Sent to the printer by a tab that closed before it printed: print again */
function reclaimStale(now: number) {
     const stale = Object.entries(pending())
          .filter(([, at]) => now - at > STALE)
          .map(([id]) => Number(id))
     if (!stale.length) return
     setPending(stale, null)
     unmark(stale)
}

type Watch = { armed: boolean; lastSeen: number }
type FailCopy = { paperRetry: string; paperFailed: string }

/** One look at the kitchen's orders (`list`): set aside the old ones once, print the new ones */
function processTickets(
     list: readonly KitchenPrintItem[],
     on: boolean,
     watch: Watch,
     copy: FailCopy,
) {
     const now = Date.now()
     watch.lastSeen = now
     if (!on || !deviceKitchenPrints()) {
          watch.armed = false
          // Turned on again later: no pile of old orders
          try {
               localStorage.removeItem(WATCHED_KEY)
          } catch {
               // Blocked storage: nothing kept
          }
          return
     }
     if (!watch.armed) {
          watch.armed = true
          const watched = readJson<number>(WATCHED_KEY, 0)
          const since = watched && now - watched < BACKLOG ? watched - 60_000 : now - RECENT
          markPrinted(list.filter((t) => Date.parse(t.at) < since).map((t) => t.id))
     }
     writeJson(WATCHED_KEY, now)
     reclaimStale(now)
     const printed = printedIds()
     const fresh = list.map((t) => t.id).filter((id) => !printed.has(id))
     if (!fresh.length) return
     markPrinted(fresh)
     setPending(fresh, now)
     printKitchenTickets(fresh, {
          onDone: () => setPending(fresh, null),
          onFail: () => {
               setPending(fresh, null)
               const again = fresh.filter((id) => {
                    const n = (tries.get(id) ?? 0) + 1
                    tries.set(id, n)
                    return n < TRIES
               })
               unmark(again)
               toast.error(again.length ? copy.paperRetry : copy.paperFailed, {
                    timeout: again.length ? undefined : 0,
               })
          },
     })
}

/**
 * Settings → Printer → kitchen tickets (decided 2026-12-17), on the POS, Kitchen display and
 * Orders pages: each order the kitchen gets prints its paper ticket once — on a device where
 * "Print on this device" and its "Kitchen tickets here" are on. Printed ids are kept on the
 * device, so several of these pages open on it, or a reload, never print one twice.
 *
 * Nothing lost (decided 2026-12-18):
 *   - the page's orders (`tickets`) come with each refresh; when it hasn't refreshed for a while
 *     (a dialog open on the POS stops its refresh) it reads them itself (`kitchenToPrint`);
 *   - on opening: orders since this device last watched still print (offline, a reload), up to
 *     30 minutes back; never watched: the last 2 minutes; older ones are set aside;
 *   - a ticket counts as printed once sent to the printer; one whose tab closed before it printed
 *     is printed again; one that couldn't print (no internet, signed out) is tried again up to 3
 *     times ("Trying again…"), then a message says to print it by hand (Kitchen ticket).
 * Renders nothing.
 */
export function KitchenAutoPrint({
     tickets,
     on,
}: {
     tickets: readonly KitchenPrintItem[]
     on: boolean
}) {
     const copy = useTranslations('ordering').m.kitchen
     // Armed once what the kitchen had before was set aside (not printed); when last looked
     const watch = useRef<Watch>({ armed: false, lastSeen: 0 })

     // Each refresh of the page brings the orders
     useEffect(() => {
          processTickets(tickets, on, watch.current, copy)
     }, [tickets, on, copy])

     // No refresh for a while (a dialog open, the POS busy): read them itself
     useEffect(() => {
          if (!on) return
          let reading = false
          const id = setInterval(() => {
               if (reading || document.visibilityState !== 'visible') return
               if (!deviceKitchenPrints() || Date.now() - watch.current.lastSeen < QUIET) return
               reading = true
               kitchenToPrint()
                    .then((list) => {
                         if (list) processTickets(list, on, watch.current, copy)
                    })
                    .catch(() => {
                         // No internet: the next look tries again
                    })
                    .finally(() => {
                         reading = false
                    })
          }, POLL)
          return () => clearInterval(id)
     }, [on, copy])
     return null
}
