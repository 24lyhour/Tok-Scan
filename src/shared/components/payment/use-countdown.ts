'use client'

import { useEffect, useState } from 'react'

/** 4:05 — what is left, in minutes and seconds (never below 0:00) */
export const mmss = (ms: number) => {
     const s = Math.max(0, Math.ceil(ms / 1000))
     return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** Milliseconds left until `until`, updated every second (a QR's lifetime) */
export function useCountdown(until: string): number {
     const [now, setNow] = useState(() => Date.now())
     useEffect(() => {
          const tick = setInterval(() => setNow(Date.now()), 1000)
          return () => clearInterval(tick)
     }, [])
     return new Date(until).getTime() - now
}
