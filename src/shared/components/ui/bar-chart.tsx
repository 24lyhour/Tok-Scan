import { cn } from '@/shared/lib/utils'

export type Bar = {
     key: string
     value: number
     /** Under the bar ('' = no label: long series show every few) */
     label: string
     /** The bar in words, e.g. "25 Nov: $412.50" (tooltip + screen readers) */
     description: string
}

/**
 * Vertical bars, plain CSS (no chart library, renders on the server); they grow in on first show
 * (none for reduced motion). Brand green; the one bar
 * that matters most (`highlight`, e.g. the peak) in saffron — guide p.16: "saffron highlights only
 * the single most important value". Screen readers get the bars as a list.
 */
export function BarChart({
     bars,
     label,
     highlight = null,
     className,
}: {
     bars: Bar[]
     /** What the chart shows */
     label: string
     highlight?: number | null
     className?: string
}) {
     const max = Math.max(0, ...bars.map((b) => b.value))
     return (
          <figure className={cn('space-y-1.5', className)}>
               <div aria-hidden className="flex h-40 items-end gap-[3px]">
                    {bars.map((bar, i) => (
                         <div
                              key={bar.key}
                              title={bar.description}
                              className="flex h-full min-w-0 flex-1 flex-col justify-end"
                         >
                              <div
                                   className={cn(
                                        'w-full origin-bottom animate-grow-up rounded-t-[3px] transition-[height] duration-500 ease-out-soft motion-reduce:animate-none',
                                        i === highlight ? 'bg-saffron-500' : 'bg-brand-600',
                                        bar.value === 0 && 'bg-line',
                                   )}
                                   style={{
                                        height: `${max ? Math.max(2, (bar.value / max) * 100) : 2}%`,
                                        // A wave from left to right, the whole chart within 0.4 s
                                        animationDelay: `${Math.round((i / bars.length) * 400)}ms`,
                                   }}
                              />
                         </div>
                    ))}
               </div>
               <div aria-hidden className="flex gap-[3px] text-[10px] leading-none text-ink-3">
                    {bars.map((bar) => (
                         <span
                              key={bar.key}
                              className="min-w-0 flex-1 overflow-visible text-center whitespace-nowrap"
                         >
                              {bar.label}
                         </span>
                    ))}
               </div>
               <figcaption className="sr-only">{label}</figcaption>
               <ul aria-label={label} className="sr-only">
                    {bars.map((bar) => (
                         <li key={bar.key}>{bar.description}</li>
                    ))}
               </ul>
          </figure>
     )
}
