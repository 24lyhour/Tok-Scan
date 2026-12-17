import type { ReactNode } from 'react'

import { cn } from '@/shared/lib/utils'

/** The 80 mm roll: its size for the printer (any length) */
export const PAPER_STYLE = '@page { size: 80mm auto; margin: 3mm; }'

/** One line of the receipt: label left, amount right */
export function Row({
     label,
     value,
     className,
}: {
     label: ReactNode
     value: ReactNode
     className?: string
}) {
     return (
          <div className={cn('flex justify-between gap-3', className)}>
               <dt>{label}</dt>
               <dd className="tabular text-right">{value}</dd>
          </div>
     )
}

export const Rule = () => <hr className="my-2 border-t border-dashed border-ink/40" />
