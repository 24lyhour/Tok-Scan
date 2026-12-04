'use client'

import { useCallback, useState, useSyncExternalStore } from 'react'

/**
 * State kept on this device (localStorage) under `key`: what a cashier typed survives closing the
 * sheet, a reload or a crash, until `clear()` (e.g. once the payment is saved). Every component
 * using the same key sees the same value. The server (and the first paint) uses `initial`; the
 * saved value follows right after, without a hydration mismatch.
 */
type Entry = { raw: string | null; value: unknown }
const cache = new Map<string, Entry>()
const listeners = new Map<string, Set<() => void>>()

function notify(key: string) {
     for (const listener of listeners.get(key) ?? []) listener()
}

function read<T>(key: string, initial: T): T {
     let raw: string | null = null
     try {
          raw = window.localStorage.getItem(key)
     } catch {
          // Private mode / storage off: behaves like plain state
     }
     const cached = cache.get(key)
     if (cached && cached.raw === raw) return cached.value as T
     let value: T = initial
     if (raw !== null) {
          try {
               value = JSON.parse(raw) as T
          } catch {
               value = initial
          }
     }
     cache.set(key, { raw, value })
     return value
}

function write(key: string, value: unknown) {
     let raw: string | null = null
     try {
          if (value === undefined) window.localStorage.removeItem(key)
          else {
               raw = JSON.stringify(value)
               window.localStorage.setItem(key, raw)
          }
     } catch {
          // Storage full or off: the value still lives in memory for this page
     }
     cache.set(key, { raw, value })
     notify(key)
}

export function usePersistedState<T>(
     key: string,
     initial: T,
): [T, (next: T | ((prev: T) => T)) => void, () => void] {
     // The first `initial` only: a stable value for the server snapshot
     const [fallback] = useState(initial)
     const subscribe = useCallback(
          (listener: () => void) => {
               const set = listeners.get(key) ?? new Set()
               set.add(listener)
               listeners.set(key, set)
               const onStorage = (e: StorageEvent) => {
                    if (e.key === key) listener()
               }
               window.addEventListener('storage', onStorage)
               return () => {
                    set.delete(listener)
                    window.removeEventListener('storage', onStorage)
               }
          },
          [key],
     )
     const value = useSyncExternalStore(
          subscribe,
          () => read(key, fallback),
          () => fallback,
     )
     const set = useCallback(
          (next: T | ((prev: T) => T)) => {
               const prev = read(key, fallback)
               write(key, typeof next === 'function' ? (next as (p: T) => T)(prev) : next)
          },
          [key, fallback],
     )
     const clear = useCallback(() => {
          try {
               window.localStorage.removeItem(key)
          } catch {
               // nothing kept
          }
          cache.set(key, { raw: null, value: fallback })
          notify(key)
     }, [key, fallback])
     return [value, set, clear]
}
