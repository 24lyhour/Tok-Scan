'use client'

import { useEffect, useRef } from 'react'

import { APP_ROUTES } from '@/shared/config/app-routes'
import { devicePrints } from '@/shared/lib/print/device-printer'
import { printInFrame } from '@/shared/lib/print/print-frame'

/** Orders already printed on this device (shared by the Kitchen display and Orders tabs) */
const KEY = 'tok-scan:printer:kitchen-printed'
const KEEP = 500

function printedIds(): Set<number> {
     try {
          const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
          return new Set(Array.isArray(saved) ? saved.filter((n) => typeof n === 'number') : [])
     } catch {
          return new Set()
     }
}

function markPrinted(ids: readonly number[]) {
     const all = [...printedIds(), ...ids].slice(-KEEP)
     try {
          localStorage.setItem(KEY, JSON.stringify(all))
     } catch {
          // Storage full or blocked: at worst a ticket prints again
     }
}

/**
 * Settings → Printer → kitchen tickets (decided 2026-12-17), on the Kitchen display and Orders
 * pages: each order the kitchen gets (`ids`, re-read every few seconds) prints its paper ticket
 * once — on a device where "Print on this device" is on. What is there when the page opens (or the
 * switch is turned on) is not printed: only orders that arrive after. Printed ids are kept on the
 * device, so both pages open on it, or a reload, never print one twice. Renders nothing.
 */
export function KitchenAutoPrint({ ids, on }: { ids: readonly number[]; on: boolean }) {
     // Armed once the orders already there were set aside (not printed)
     const armed = useRef(false)
     useEffect(() => {
          if (!on || !devicePrints()) {
               armed.current = false
               return
          }
          if (!armed.current) {
               armed.current = true
               markPrinted(ids)
               return
          }
          const printed = printedIds()
          const fresh = ids.filter((id) => !printed.has(id))
          if (!fresh.length) return
          markPrinted(fresh)
          printInFrame(`${APP_ROUTES.kitchenTickets}?ids=${fresh.join(',')}&print=1`)
     }, [ids, on])
     return null
}
