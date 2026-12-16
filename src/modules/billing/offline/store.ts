'use client'

import { useSyncExternalStore } from 'react'

import {
     OFFLINE_QUEUE_MAX,
     type OfflineSale,
     type OfflineSnapshot,
     offlineReceiptNumber,
} from '../logic/offline-sale'

/**
 * This device's offline sales (browser storage): the POS's saved copy (menu, taxes, drawer …)
 * and the sales made with no internet, waiting to be sent. Every open tab sees the same list.
 */
const SNAPSHOT_KEY = 'tok-scan:offline:snapshot'
const SALES_KEY = 'tok-scan:offline:sales'
const DEVICE_KEY = 'tok-scan:offline:device'
const COUNT_KEY = 'tok-scan:offline:count'
/** This tab changed the list (other tabs hear the browser's `storage` event) */
const CHANGED = 'tok-scan:offline:changed'

function read<T>(key: string): T | null {
     try {
          const raw = localStorage.getItem(key)
          return raw ? (JSON.parse(raw) as T) : null
     } catch {
          return null
     }
}

function write(key: string, value: unknown): boolean {
     try {
          localStorage.setItem(key, JSON.stringify(value))
          window.dispatchEvent(new Event(CHANGED))
          return true
     } catch {
          // Storage full or blocked (private window): nothing saved
          return false
     }
}

export const readSnapshot = () => read<OfflineSnapshot>(SNAPSHOT_KEY)
export const saveSnapshot = (snapshot: OfflineSnapshot) => write(SNAPSHOT_KEY, snapshot)

export const readSales = (): OfflineSale[] => {
     const sales = read<OfflineSale[]>(SALES_KEY)
     return Array.isArray(sales) ? sales : []
}

/** Keeps a sale made offline; false when the device can't hold more (send them first) */
export function addSale(sale: OfflineSale): boolean {
     const sales = readSales()
     if (sales.length >= OFFLINE_QUEUE_MAX) return false
     return write(SALES_KEY, [...sales, sale])
}

/** Sent: off the list. Not sent: why (shown on the POS) */
export function updateSale(id: string, change: { sent: true } | Pick<OfflineSale, 'problem'>) {
     const sales = readSales()
     write(
          SALES_KEY,
          'sent' in change
               ? sales.filter((s) => s.id !== id)
               : sales.map((s) => (s.id === id ? { ...s, problem: change.problem } : s)),
     )
}

/** The next temporary receipt number on this device: OFF-AB12-0001, OFF-AB12-0002 … */
export function nextReceiptNumber(): string {
     let device = read<string>(DEVICE_KEY)
     if (!device) {
          device = crypto.randomUUID().slice(0, 4)
          write(DEVICE_KEY, device)
     }
     const n = (read<number>(COUNT_KEY) ?? 0) + 1
     write(COUNT_KEY, n)
     return offlineReceiptNumber(device, n)
}

function subscribe(onChange: () => void) {
     const onStorage = (e: StorageEvent) => {
          if (e.key === null || e.key.startsWith('tok-scan:offline:')) onChange()
     }
     window.addEventListener(CHANGED, onChange)
     window.addEventListener('storage', onStorage)
     return () => {
          window.removeEventListener(CHANGED, onChange)
          window.removeEventListener('storage', onStorage)
     }
}

// The same list object until the stored text changes (React compares by reference)
let cached: { raw: string | null; sales: OfflineSale[] } = { raw: null, sales: [] }
function salesNow(): OfflineSale[] {
     let raw: string | null = null
     try {
          raw = localStorage.getItem(SALES_KEY)
     } catch {
          raw = null
     }
     if (raw !== cached.raw) cached = { raw, sales: readSales() }
     return cached.sales
}
const NONE: OfflineSale[] = []

/** The sales waiting on this device, live (this tab and the others) */
export function useOfflineSales(): OfflineSale[] {
     return useSyncExternalStore(subscribe, salesNow, () => NONE)
}
