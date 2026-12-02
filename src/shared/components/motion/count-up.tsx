'use client'

import { useEffect, useRef, useState } from 'react'

import { formatMoney, localizeDigits } from '@/shared/i18n/format'
import type { Locale } from '@/shared/i18n/locales'
import { cn } from '@/shared/lib/utils'

/** count: 12 (the reader's digits) · money: $19.50 / $20 · cents: always $20.00 */
export type CountFormat = 'count' | 'money' | 'cents'

const DURATION = 900
/** Fast, then settles (ease-out cubic) */
const easeOut = (t: number) => 1 - (1 - t) ** 3

const show = (value: number, format: CountFormat, locale: Locale) =>
     format === 'count'
          ? localizeDigits(Math.round(value), locale)
          : formatMoney(value, 'USD', { cents: format === 'cents' })

/**
 * A number that counts up to its value — from 0 the first time, then from the old value whenever
 * it changes (a live refresh, another period). Stat cards on the dashboard and the reports.
 * - The server renders the real value (screen readers, tests, no JavaScript — see the layout's
 *   <noscript> rule); it is hidden until the count starts, so it never flashes "final → 0".
 * - prefers-reduced-motion: the value as it is, no counting.
 * - While counting, money keeps the final value's decimals, so the width does not jump.
 */
export function CountUp({
     value,
     format = 'count',
     locale,
     className,
}: {
     value: number
     format?: CountFormat
     locale: Locale
     className?: string
}) {
     /** The value on screen while counting; null = the real value */
     const [tween, setTween] = useState<number | null>(null)
     const [started, setStarted] = useState(false)
     /** What was shown before this value (null: nothing yet → count from 0) */
     const before = useRef<number | null>(null)

     useEffect(() => {
          const from = before.current ?? 0
          before.current = value
          if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || from === value) {
               const frame = requestAnimationFrame(() => {
                    setTween(null)
                    setStarted(true)
               })
               return () => cancelAnimationFrame(frame)
          }
          const decimals =
               format === 'count' ? 0 : format === 'cents' || !Number.isInteger(value) ? 2 : 0
          const start = performance.now()
          let frame = requestAnimationFrame(function step(now) {
               const t = Math.min(1, (now - start) / DURATION)
               setStarted(true)
               setTween(
                    t < 1 ? Number((from + (value - from) * easeOut(t)).toFixed(decimals)) : null,
               )
               if (t < 1) frame = requestAnimationFrame(step)
          })
          return () => cancelAnimationFrame(frame)
     }, [value, format])

     return (
          <span
               data-count-up={started ? 'in' : 'out'}
               className={cn(
                    'tabular',
                    !started && 'opacity-0 motion-reduce:opacity-100',
                    className,
               )}
          >
               {show(tween ?? value, format, locale)}
          </span>
     )
}
