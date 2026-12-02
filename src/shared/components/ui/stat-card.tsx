import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { interpolate, localizeDigits } from '@/shared/i18n/format'
import type { Locale } from '@/shared/i18n/locales'
import { cn } from '@/shared/lib/utils'

import { Card } from './card'

/**
 * One number with a label and icon (guide p.8 stat cards), fading in. Reused by dashboards and
 * reports; pass a <CountUp> as `value` for a number that counts up.
 */
export function StatCard({
     label,
     value,
     icon: Icon,
     footer,
     className,
}: {
     label: string
     value: ReactNode
     icon: LucideIcon
     /** e.g. a trend line or "↑ 12.4%" */
     footer?: ReactNode
     className?: string
}) {
     return (
          <Card
               className={cn(
                    'gap-2 rounded-2xl px-4 py-4 ring-line animate-in duration-500 fade-in-0 slide-in-from-bottom-1 motion-reduce:animate-none',
                    className,
               )}
          >
               <div className="flex items-start justify-between gap-2">
                    <p className="text-xs text-ink-3">{label}</p>
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-paper text-ink-2">
                         <Icon aria-hidden className="size-4" />
                    </span>
               </div>
               <p className="tabular text-2xl font-bold tracking-tight text-ink">{value}</p>
               {footer}
          </Card>
     )
}

/**
 * The line under a StatCard's number: a trend ("↑ 12.4% vs …" green, "↓ …" red), a warning
 * (red, no arrow) or a plain note.
 */
export function StatNote({
     tone = 'muted',
     children,
}: {
     tone?: 'up' | 'down' | 'alert' | 'muted'
     children: ReactNode
}) {
     return (
          <p
               className={cn(
                    'text-xs font-medium',
                    tone === 'up' && 'text-success',
                    (tone === 'down' || tone === 'alert') && 'text-error',
                    tone === 'muted' && 'text-ink-3',
               )}
          >
               {tone === 'up' ? '↑ ' : tone === 'down' ? '↓ ' : ''}
               {children}
          </p>
     )
}

/**
 * "↑ 12.4% vs this time yesterday": a % change (green up, red down) in the reader's digits, or
 * `none` when there's nothing to compare with. `label` holds a `{change}` placeholder.
 */
export function TrendNote({
     change,
     label,
     none,
     locale,
}: {
     change: number | null
     label: string
     none: string
     locale: Locale
}) {
     if (change === null) return <StatNote>{none}</StatNote>
     return (
          <StatNote tone={change > 0 ? 'up' : change < 0 ? 'down' : 'muted'}>
               {interpolate(label, { change: `${localizeDigits(Math.abs(change), locale)}%` })}
          </StatNote>
     )
}
