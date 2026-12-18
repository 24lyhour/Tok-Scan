'use client'

import { useSyncExternalStore } from 'react'

/**
 * This device's printer (decided 2026-12-17), saved on the device (localStorage), not the branch:
 *   - "Print on this device": a phone or a computer with no printer turns it off and never prints
 *     by itself, while the counter's computer keeps printing. Missing: on.
 *   - Kitchen tickets here: off on the counter when the kitchen has its own computer and printer,
 *     so a new order's ticket prints once, in the kitchen. Missing: on (one tablet does it all).
 *     With no internet the kitchen gets nothing, so the offline register prints them anyway.
 *   - Paper width: the roll in this device's printer, 80 mm (most) or 58 mm (small, cheap
 *     printers). Missing: 80 mm.
 * Every open tab on the device follows a change.
 */
const KEY = 'tok-scan:printer:device'
const KITCHEN_KEY = 'tok-scan:printer:kitchen'
const PAPER_KEY = 'tok-scan:printer:paper'

export const PAPER_WIDTHS = ['80', '58'] as const
export type PaperWidth = (typeof PAPER_WIDTHS)[number]

const listeners = new Set<() => void>()
function subscribe(onChange: () => void) {
     listeners.add(onChange)
     window.addEventListener('storage', onChange)
     return () => {
          listeners.delete(onChange)
          window.removeEventListener('storage', onChange)
     }
}

function read(key: string): string | null {
     try {
          return localStorage.getItem(key)
     } catch {
          return null
     }
}

function save(key: string, value: string) {
     try {
          localStorage.setItem(key, value)
     } catch {
          // Storage blocked: the setting lasts until the page closes
     }
     listeners.forEach((listener) => listener())
}

/** This device prints by itself (read when printing) */
export function devicePrints(): boolean {
     return read(KEY) !== '0'
}

export function setDevicePrints(on: boolean) {
     save(KEY, on ? '1' : '0')
}

/** The switch's value, kept up to date (the server can't know it: on) */
export function useDevicePrints(): boolean {
     return useSyncExternalStore(subscribe, devicePrints, () => true)
}

/** This device prints the kitchen's tickets of new orders (and prints at all) */
export function deviceKitchenPrints(): boolean {
     return devicePrints() && read(KITCHEN_KEY) !== '0'
}

export function setDeviceKitchenPrints(on: boolean) {
     save(KITCHEN_KEY, on ? '1' : '0')
}

/** The kitchen switch's own value, kept up to date (the server can't know it: on) */
export function useDeviceKitchenPrints(): boolean {
     return useSyncExternalStore(
          subscribe,
          () => read(KITCHEN_KEY) !== '0',
          () => true,
     )
}

/** The paper in this device's printer */
export function devicePaper(): PaperWidth {
     return read(PAPER_KEY) === '58' ? '58' : '80'
}

export function setDevicePaper(width: PaperWidth) {
     save(PAPER_KEY, width)
}

/** The paper width, kept up to date (the server can't know it: 80 mm) */
export function useDevicePaper(): PaperWidth {
     return useSyncExternalStore(subscribe, devicePaper, () => '80')
}
