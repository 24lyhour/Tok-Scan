'use client'

import { createContext, type ReactNode, useContext, useMemo, useSyncExternalStore } from 'react'

import type { MenuDish } from '@/modules/catalog/rules'
import type { TranslatedText } from '@/shared/i18n/translated-text'

import { ORDER_LIMITS } from '../../collections/orders/constants'

/** A picked choice: the dish's option group index → choice index */
export type CartChoice = { group: number; choice: number }

/** One line in the guest's cart (prices are only an estimate — the server prices the order) */
export type CartLine = {
     id: string
     dish: number
     name: MenuDish['name']
     /** The picked choices' names, for "Large · Extra rice" */
     optionNames: TranslatedText[]
     choices: CartChoice[]
     unitPrice: number
     quantity: number
     note: string
}

type Cart = {
     lines: CartLine[]
     note: string
     count: number
     add: (line: Omit<CartLine, 'id'>) => void
     setQuantity: (id: string, quantity: number) => void
     remove: (id: string) => void
     setNote: (note: string) => void
     clear: () => void
}

const CartContext = createContext<Cart | null>(null)

type Saved = { lines: CartLine[]; note: string }
const EMPTY: Saved = { lines: [], note: '' }

/**
 * The cart kept in the browser per table (localStorage), read with useSyncExternalStore: the server
 * and the first paint see an empty cart, then the saved one. Storage can be blocked (private mode):
 * the cart then just lives in memory.
 */
const memory = new Map<string, Saved>()
const listeners = new Set<() => void>()
const cache = new Map<string, { raw: string | null; value: Saved }>()

function read(key: string): Saved {
     let raw: string | null = null
     try {
          raw = localStorage.getItem(key)
     } catch {
          return memory.get(key) ?? EMPTY
     }
     const hit = cache.get(key)
     if (hit && hit.raw === raw) return hit.value
     let value = EMPTY
     try {
          const parsed: unknown = JSON.parse(raw ?? 'null')
          if (
               parsed &&
               typeof parsed === 'object' &&
               'lines' in parsed &&
               Array.isArray(parsed.lines)
          ) {
               value = {
                    lines: parsed.lines,
                    note: 'note' in parsed && typeof parsed.note === 'string' ? parsed.note : '',
               }
          }
     } catch {
          // Unreadable: a fresh cart
     }
     cache.set(key, { raw, value })
     return value
}

function write(key: string, value: Saved) {
     memory.set(key, value)
     try {
          localStorage.setItem(key, JSON.stringify(value))
     } catch {
          // No storage: memory only
     }
     listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
     listeners.add(listener)
     window.addEventListener('storage', listener)
     return () => {
          listeners.delete(listener)
          window.removeEventListener('storage', listener)
     }
}

const clamp = (q: number) => Math.min(ORDER_LIMITS.quantity, q)

/** The same dish with the same choices and note → one line with a bigger quantity */
const sameLine = (a: Omit<CartLine, 'id'>, b: CartLine) =>
     a.dish === b.dish &&
     a.note === b.note &&
     JSON.stringify(a.choices) === JSON.stringify(b.choices)

/**
 * The guest's cart, on their phone only (guide: the cart is the guest's until "Send order"), kept
 * per table so a reload or "Order more" doesn't lose it.
 */
export function CartProvider({
     storageKey,
     children,
}: {
     storageKey: string
     children: ReactNode
}) {
     const saved = useSyncExternalStore(
          subscribe,
          () => read(storageKey),
          () => EMPTY,
     )
     const cart = useMemo<Cart>(() => {
          const set = (next: Partial<Saved>) => write(storageKey, { ...read(storageKey), ...next })
          const lines = saved.lines
          return {
               lines,
               note: saved.note,
               count: lines.reduce((sum, l) => sum + l.quantity, 0),
               add: (line) => {
                    const all = read(storageKey).lines
                    const same = all.find((l) => sameLine(line, l))
                    set({
                         lines: same
                              ? all.map((l) =>
                                     l === same
                                          ? { ...l, quantity: clamp(l.quantity + line.quantity) }
                                          : l,
                                )
                              : [...all, { ...line, id: crypto.randomUUID() }],
                    })
               },
               setQuantity: (id, quantity) => {
                    const all = read(storageKey).lines
                    set({
                         lines:
                              quantity < 1
                                   ? all.filter((l) => l.id !== id)
                                   : all.map((l) =>
                                          l.id === id ? { ...l, quantity: clamp(quantity) } : l,
                                     ),
                    })
               },
               remove: (id) => set({ lines: read(storageKey).lines.filter((l) => l.id !== id) }),
               setNote: (note) => set({ note }),
               clear: () => set({ lines: [], note: '' }),
          }
     }, [saved, storageKey])
     return <CartContext.Provider value={cart}>{children}</CartContext.Provider>
}

export function useCart(): Cart {
     const cart = useContext(CartContext)
     if (!cart) throw new Error('useCart must be used inside <CartProvider>')
     return cart
}
