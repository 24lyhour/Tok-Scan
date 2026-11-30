import { ChevronDown } from 'lucide-react'
import type { ComponentProps } from 'react'

import { cn } from '@/shared/lib/utils'

import { inputClass } from './field'

/**
 * THE dropdown for tok-scan forms: a native <select> (keyboard, phones, screen readers just work)
 * with our own chevron and room for it — the browser's arrow sits against the edge.
 *   <Select {...form.fieldProps('category')} defaultValue="…">…<option/>…</Select>
 * `compact`: the 40 px height of table toolbars (filters next to a search box).
 */
export function Select({
     className,
     compact = false,
     children,
     ...props
}: ComponentProps<'select'> & { compact?: boolean }) {
     return (
          <span className={cn('relative block', compact && 'inline-block')}>
               <select
                    {...props}
                    className={cn(
                         inputClass,
                         'cursor-pointer appearance-none pr-10',
                         compact && 'h-10 rounded-xl pr-9 pl-3 text-sm',
                         className,
                    )}
               >
                    {children}
               </select>
               <ChevronDown
                    aria-hidden
                    className={cn(
                         'pointer-events-none absolute top-1/2 size-4 -translate-y-1/2 text-ink-3',
                         compact ? 'right-3' : 'right-3.5',
                    )}
               />
          </span>
     )
}
