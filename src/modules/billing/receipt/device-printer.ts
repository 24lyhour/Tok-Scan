'use client'

import { useSyncExternalStore } from 'react'

/**
 * "Print on this device" (decided 2026-12-17): saved on the device (localStorage), not the branch
 * — a phone or a computer with no printer turns it off and never prints by itself, while the
 * counter's computer keeps printing. Missing: on. Every open tab on the device follows a change.
 */
const KEY = 'tok-scan:printer:device'

const listeners = new Set<() => void>()
function subscribe(onChange: () => void) {
     listeners.add(onChange)
     window.addEventListener('storage', onChange)
     return () => {
          listeners.delete(onChange)
          window.removeEventListener('storage', onChange)
     }
}

/** This device prints by itself (read when printing) */
export function devicePrints(): boolean {
     try {
          return localStorage.getItem(KEY) !== '0'
     } catch {
          return true
     }
}

export function setDevicePrints(on: boolean) {
     localStorage.setItem(KEY, on ? '1' : '0')
     listeners.forEach((listener) => listener())
}

/** The switch's value, kept up to date (the server can't know it: on) */
export function useDevicePrints(): boolean {
     return useSyncExternalStore(subscribe, devicePrints, () => true)
}
