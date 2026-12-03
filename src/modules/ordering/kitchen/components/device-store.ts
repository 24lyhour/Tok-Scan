'use client'

import { useSyncExternalStore } from 'react'

/**
 * What one kitchen screen remembers (localStorage): sound on/off and the dish lines ticked off.
 * Read with useSyncExternalStore: the server and the first paint see the defaults, then the saved
 * values. Storage can be blocked (private mode): the values then live in memory.
 */
const SOUND_KEY = 'tok-scan:kitchen-sound'
const DONE_KEY = 'tok-scan:kitchen-done'

const memory = new Map<string, string>()
const listeners = new Set<() => void>()

function read(key: string): string | null {
     try {
          return localStorage.getItem(key)
     } catch {
          return memory.get(key) ?? null
     }
}

function write(key: string, value: string) {
     try {
          localStorage.setItem(key, value)
     } catch {
          memory.set(key, value)
     }
     listeners.forEach((l) => l())
}

const subscribe = (listener: () => void) => {
     listeners.add(listener)
     return () => listeners.delete(listener)
}

/** Sound on new tickets: on by default (a kitchen must hear new orders) */
export function useSound(): [boolean, (on: boolean) => void] {
     const on = useSyncExternalStore(
          subscribe,
          () => read(SOUND_KEY) !== 'off',
          () => true,
     )
     return [on, (next) => write(SOUND_KEY, next ? 'on' : 'off')]
}

/** A dish line's key: order id + line number */
export const lineKey = (orderId: number, line: number) => `${orderId}:${line}`

/**
 * The ticked-off lines (a string snapshot, so React compares it cheaply). `keep` = the orders still
 * on the board: ticks of orders that left it are dropped when the next tick is saved.
 */
export function useDoneLines(): [Set<string>, (key: string, keep: readonly number[]) => void] {
     const raw = useSyncExternalStore(
          subscribe,
          () => read(DONE_KEY) ?? '',
          () => '',
     )
     const done = new Set(raw ? raw.split(',') : [])
     const toggle = (key: string, keep: readonly number[]) => {
          const next = new Set(done)
          if (next.has(key)) next.delete(key)
          else next.add(key)
          const live = new Set(keep.map(String))
          write(DONE_KEY, [...next].filter((k) => live.has(k.split(':')[0]!)).join(','))
     }
     return [done, toggle]
}
