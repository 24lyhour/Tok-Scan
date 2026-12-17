'use client'

import { useSyncExternalStore } from 'react'

import {
     OFFLINE_QUEUE_MAX,
     type OfflineCashMove,
     type OfflineKitchen,
     type OfflineSale,
     type OfflineShiftEvent,
     type OfflineSendProblem,
     type OfflineSnapshot,
     type OfflineTab,
     offlineReceiptNumber,
} from '../logic/offline-sale'

/**
 * This device's offline sales, in IndexedDB (web.dev "Offline data": structured data, not the
 * synchronous localStorage; the service worker can read it too): the POS's saved copy (menu,
 * taxes, drawer, tables, My shift …), the sales made with no internet, the tables served with no
 * internet and the My shift taps (clock in, breaks, clock out), waiting to be sent. The browser is asked to keep it (persistent storage), so they
 * aren't cleared when the device runs low on space. Every open tab sees the same lists
 * (BroadcastChannel).
 */
const DB_NAME = 'tok-scan-offline'
const DB_VERSION = 4
/** Key → value: the snapshot, this device's id, its receipt count */
const KV = 'kv'
/** One record per waiting sale, by its id */
const SALES = 'sales'
/** One record per table served offline (its rounds, its payment), by its id */
const TABS = 'tabs'
/** One record per My shift tap made offline, by its id */
const SHIFT = 'shift'
/** One record per pay in / pay out made offline, by its id */
const MOVES = 'moves'
const SNAPSHOT_KEY = 'snapshot'
const DEVICE_KEY = 'device'
const COUNT_KEY = 'count'
const CHANNEL = 'tok-scan-offline'

let opening: Promise<IDBDatabase> | null = null

function openDb(): Promise<IDBDatabase> {
     opening ??= new Promise<IDBDatabase>((resolve, reject) => {
          const request = indexedDB.open(DB_NAME, DB_VERSION)
          request.onupgradeneeded = () => {
               const db = request.result
               if (!db.objectStoreNames.contains(KV)) db.createObjectStore(KV)
               if (!db.objectStoreNames.contains(SALES))
                    db.createObjectStore(SALES, { keyPath: 'id' })
               if (!db.objectStoreNames.contains(TABS))
                    db.createObjectStore(TABS, { keyPath: 'id' })
               if (!db.objectStoreNames.contains(SHIFT))
                    db.createObjectStore(SHIFT, { keyPath: 'id' })
               if (!db.objectStoreNames.contains(MOVES))
                    db.createObjectStore(MOVES, { keyPath: 'id' })
          }
          request.onsuccess = () => {
               const db = request.result
               // A newer version of the app opened the database in another tab: let it
               db.onversionchange = () => {
                    db.close()
                    opening = null
               }
               resolve(db)
          }
          request.onerror = () => reject(request.error)
     }).catch((error: unknown) => {
          // Blocked (private window) or failed: try again next time
          opening = null
          throw error
     })
     return opening
}

/** Runs `work` in one transaction; resolves once it is saved, with what `work` returned */
async function inTransaction<T>(
     stores: string[],
     mode: IDBTransactionMode,
     work: (tx: IDBTransaction) => Promise<T> | T,
): Promise<T> {
     const db = await openDb()
     const tx = db.transaction(stores, mode)
     const done = new Promise<void>((resolve, reject) => {
          tx.oncomplete = () => resolve()
          tx.onerror = () => reject(tx.error)
          tx.onabort = () => reject(tx.error)
     })
     const result = await work(tx)
     await done
     return result
}

const asPromise = <T>(request: IDBRequest<T>) =>
     new Promise<T>((resolve, reject) => {
          request.onsuccess = () => resolve(request.result)
          request.onerror = () => reject(request.error)
     })

/* ───────── the live lists of waiting sales and tables (this tab and the others) ───────── */

/** What waits on this device: sales, tables served offline, My shift taps, pay in / out */
export type OfflineQueue = {
     sales: OfflineSale[]
     tabs: OfflineTab[]
     shift: OfflineShiftEvent[]
     moves: OfflineCashMove[]
}

const NONE: OfflineQueue = { sales: [], tabs: [], shift: [], moves: [] }
let cached: OfflineQueue = NONE
const listeners = new Set<() => void>()
let channel: BroadcastChannel | null = null

const byTime = (a: OfflineSale, b: OfflineSale) => a.at.localeCompare(b.at)

/** Reads the lists again and tells everyone showing them */
async function refresh() {
     try {
          const [sales, tabs, shift, moves] = await Promise.all([
               readSales(),
               readTabs(),
               readShiftEvents(),
               readMoves(),
          ])
          cached = { sales, tabs, shift, moves }
     } catch {
          cached = NONE
     }
     for (const listener of listeners) listener()
}

/** This tab changed the list: show it here, and tell the other tabs */
function changed() {
     void refresh()
     channel?.postMessage('changed')
}

function subscribe(onChange: () => void) {
     listeners.add(onChange)
     if (!channel && typeof BroadcastChannel !== 'undefined') {
          channel = new BroadcastChannel(CHANNEL)
          channel.onmessage = () => void refresh()
     }
     void refresh()
     return () => {
          listeners.delete(onChange)
     }
}

/** The sales and tables waiting on this device, live */
export function useOfflineQueue(): OfflineQueue {
     return useSyncExternalStore(
          subscribe,
          () => cached,
          () => NONE,
     )
}

/** How many things wait to be sent: each sale, table served offline and My shift tap */
export const waitingCount = (queue: OfflineQueue) =>
     queue.sales.length + queue.tabs.length + queue.shift.length + queue.moves.length

/* ───────── reading and writing ───────── */

/** Asks the browser to keep this site's storage even when the device is low on space */
async function keepStorage() {
     try {
          if (navigator.storage?.persisted && !(await navigator.storage.persisted())) {
               await navigator.storage.persist?.()
          }
     } catch {
          // Not supported: the browser decides
     }
}

export async function readSnapshot(): Promise<OfflineSnapshot | null> {
     try {
          const value = await inTransaction([KV], 'readonly', (tx) =>
               asPromise(tx.objectStore(KV).get(SNAPSHOT_KEY)),
          )
          return (value as OfflineSnapshot | undefined) ?? null
     } catch {
          return null
     }
}

/** Saved each time the POS loads online; false when the device's storage refused it */
export async function saveSnapshot(snapshot: OfflineSnapshot): Promise<boolean> {
     try {
          await inTransaction([KV], 'readwrite', (tx) => {
               tx.objectStore(KV).put(snapshot, SNAPSHOT_KEY)
          })
          void keepStorage()
          return true
     } catch {
          return false
     }
}

/** The waiting sales, oldest first */
export async function readSales(): Promise<OfflineSale[]> {
     const sales = await inTransaction([SALES], 'readonly', (tx) =>
          asPromise(tx.objectStore(SALES).getAll() as IDBRequest<OfflineSale[]>),
     )
     return sales.sort(byTime)
}

/** Keeps a sale made offline; false when the device can't hold more (send them first) */
export async function addSale(sale: OfflineSale): Promise<boolean> {
     try {
          const added = await inTransaction([SALES], 'readwrite', async (tx) => {
               const store = tx.objectStore(SALES)
               if ((await asPromise(store.count())) >= OFFLINE_QUEUE_MAX) return false
               store.add(sale)
               return true
          })
          if (added) changed()
          return added
     } catch {
          return false
     }
}

/** Sent: off the list. Not sent: why (shown on the POS) */
export async function updateSale(
     id: string,
     change: { sent: true } | Pick<OfflineSale, 'problem'>,
): Promise<void> {
     await inTransaction([SALES], 'readwrite', async (tx) => {
          const store = tx.objectStore(SALES)
          if ('sent' in change) {
               store.delete(id)
               return
          }
          const sale = (await asPromise(store.get(id))) as OfflineSale | undefined
          if (sale) store.put({ ...sale, problem: change.problem })
     })
     changed()
}

/** The kitchen's next step on a waiting sale (Start, Ready, Served) */
export async function updateSaleKitchen(id: string, kitchen: OfflineKitchen): Promise<void> {
     await inTransaction([SALES], 'readwrite', async (tx) => {
          const store = tx.objectStore(SALES)
          const sale = (await asPromise(store.get(id))) as OfflineSale | undefined
          if (sale) store.put({ ...sale, kitchen })
     })
     changed()
}

/** The next temporary receipt number on this device: OFF-AB12-0001, OFF-AB12-0002 … */
export async function nextReceiptNumber(): Promise<string> {
     return inTransaction([KV], 'readwrite', async (tx) => {
          const store = tx.objectStore(KV)
          let device = (await asPromise(store.get(DEVICE_KEY))) as string | undefined
          if (!device) {
               device = crypto.randomUUID().slice(0, 4)
               store.put(device, DEVICE_KEY)
          }
          const n = (((await asPromise(store.get(COUNT_KEY))) as number | undefined) ?? 0) + 1
          store.put(n, COUNT_KEY)
          return offlineReceiptNumber(device, n)
     })
}

/* ───────── tables served offline ───────── */

/** The tables served offline, oldest first (sent in that order: a table's earlier guests first) */
export async function readTabs(): Promise<OfflineTab[]> {
     const tabs = await inTransaction([TABS], 'readonly', (tx) =>
          asPromise(tx.objectStore(TABS).getAll() as IDBRequest<OfflineTab[]>),
     )
     return tabs.sort((a, b) => a.startedAt.localeCompare(b.startedAt))
}

/** Keeps a table's rounds and payment (a new round, or paid); false when storage refused it */
export async function saveTab(tab: OfflineTab): Promise<boolean> {
     try {
          const saved = await inTransaction([TABS], 'readwrite', async (tx) => {
               const store = tx.objectStore(TABS)
               if (
                    !(await asPromise(store.getKey(tab.id))) &&
                    (await asPromise(store.count())) >= OFFLINE_QUEUE_MAX
               ) {
                    return false
               }
               store.put(tab)
               return true
          })
          if (saved) changed()
          return saved
     } catch {
          return false
     }
}

/** Sent (or settled by hand on the POS): off the list. Not sent: why (shown on the POS) */
export async function updateTab(
     id: string,
     change: { sent: true } | { problem: OfflineSendProblem },
): Promise<void> {
     await inTransaction([TABS], 'readwrite', async (tx) => {
          const store = tx.objectStore(TABS)
          if ('sent' in change) {
               store.delete(id)
               return
          }
          const tab = (await asPromise(store.get(id))) as OfflineTab | undefined
          if (tab) store.put({ ...tab, problem: change.problem })
     })
     changed()
}

/** The kitchen's next step on a round of a table served offline (Start, Ready, Served) */
export async function updateRoundKitchen(
     tabId: string,
     roundId: string,
     kitchen: OfflineKitchen,
): Promise<void> {
     await inTransaction([TABS], 'readwrite', async (tx) => {
          const store = tx.objectStore(TABS)
          const tab = (await asPromise(store.get(tabId))) as OfflineTab | undefined
          if (!tab) return
          store.put({
               ...tab,
               rounds: tab.rounds.map((r) => (r.id === roundId ? { ...r, kitchen } : r)),
          })
     })
     changed()
}

/* ───────── My shift taps made offline ───────── */

/** The My shift taps, oldest first */
export async function readShiftEvents(): Promise<OfflineShiftEvent[]> {
     const events = await inTransaction([SHIFT], 'readonly', (tx) =>
          asPromise(tx.objectStore(SHIFT).getAll() as IDBRequest<OfflineShiftEvent[]>),
     )
     return events.sort((a, b) => a.at.localeCompare(b.at))
}

/** Keeps a My shift tap; false when the device can't hold more (send them first) */
export async function addShiftEvent(event: OfflineShiftEvent): Promise<boolean> {
     try {
          const added = await inTransaction([SHIFT], 'readwrite', async (tx) => {
               const store = tx.objectStore(SHIFT)
               if ((await asPromise(store.count())) >= OFFLINE_QUEUE_MAX) return false
               store.add(event)
               return true
          })
          if (added) changed()
          return added
     } catch {
          return false
     }
}

/** Sent: off the list. Not sent: why (shown on the POS) */
export async function updateShiftEvent(
     id: string,
     change: { sent: true } | { problem: OfflineSendProblem },
): Promise<void> {
     await inTransaction([SHIFT], 'readwrite', async (tx) => {
          const store = tx.objectStore(SHIFT)
          if ('sent' in change) {
               store.delete(id)
               return
          }
          const event = (await asPromise(store.get(id))) as OfflineShiftEvent | undefined
          if (event) store.put({ ...event, problem: change.problem })
     })
     changed()
}

/* ───────── pay in / pay out made offline ───────── */

/** The pay ins / outs, oldest first */
export async function readMoves(): Promise<OfflineCashMove[]> {
     const moves = await inTransaction([MOVES], 'readonly', (tx) =>
          asPromise(tx.objectStore(MOVES).getAll() as IDBRequest<OfflineCashMove[]>),
     )
     return moves.sort((a, b) => a.at.localeCompare(b.at))
}

/** Keeps a pay in / out; false when the device can't hold more (send them first) */
export async function addMove(move: OfflineCashMove): Promise<boolean> {
     try {
          const added = await inTransaction([MOVES], 'readwrite', async (tx) => {
               const store = tx.objectStore(MOVES)
               if ((await asPromise(store.count())) >= OFFLINE_QUEUE_MAX) return false
               store.add(move)
               return true
          })
          if (added) changed()
          return added
     } catch {
          return false
     }
}

/** Sent: off the list. Not sent: why (shown on the POS) */
export async function updateMove(
     id: string,
     change: { sent: true } | { problem: OfflineSendProblem },
): Promise<void> {
     await inTransaction([MOVES], 'readwrite', async (tx) => {
          const store = tx.objectStore(MOVES)
          if ('sent' in change) {
               store.delete(id)
               return
          }
          const move = (await asPromise(store.get(id))) as OfflineCashMove | undefined
          if (move) store.put({ ...move, problem: change.problem })
     })
     changed()
}
