'use client'

import { Printer } from 'lucide-react'

import { cn } from '@/shared/lib/utils'

const VARIANTS = {
     primary: 'bg-brand-700 text-white hover:bg-brand-800',
     outline: 'border border-line bg-white text-ink hover:bg-paper',
} as const

/** Opens the browser's print dialog: print on paper, or "Save as PDF". Hidden when printing. */
export function PrintButton({
     label,
     variant = 'primary',
     className,
}: {
     label: string
     /** `outline` next to a primary action (the plan receipt's Download PDF) */
     variant?: keyof typeof VARIANTS
     className?: string
}) {
     return (
          <button
               type="button"
               onClick={() => window.print()}
               className={cn(
                    'inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-semibold focus-visible:ring-3 focus-visible:ring-brand-300 focus-visible:outline-none print:hidden',
                    VARIANTS[variant],
                    className,
               )}
          >
               <Printer aria-hidden className="size-4" />
               {label}
          </button>
     )
}
