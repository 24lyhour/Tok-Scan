'use client'

import { useEffect, useState } from 'react'

import { formatTime } from '@/shared/i18n/format'
import type { Locale } from '@/shared/i18n/locales'

import { clockOf } from '../../logic/clock'

/** The restaurant's time, updated every 15 s (the server renders the first one) */
export function RestaurantClock({ initial, locale }: { initial: number; locale: Locale }) {
     const [now, setNow] = useState(initial)
     useEffect(() => {
          const timer = setInterval(() => setNow(Date.now()), 15_000)
          return () => clearInterval(timer)
     }, [])
     return <time className="tabular">{formatTime(clockOf(now), locale)}</time>
}
