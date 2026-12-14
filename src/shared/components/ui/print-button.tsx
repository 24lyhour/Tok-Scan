'use client'

import { Printer } from 'lucide-react'

import { cn } from '@/shared/lib/utils'

/** Opens the browser's print dialog: print on paper, or "Save as PDF". Hidden when printing. */
export function PrintButton({ label, className }: { label: string; className?: string }) {
     return (
          <button
               type="button"
               onClick={() => window.print()}
               className={cn(
                    'inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800 focus-visible:ring-3 focus-visible:ring-brand-300 focus-visible:outline-none print:hidden',
                    className,
               )}
          >
               <Printer aria-hidden className="size-4" />
               {label}
          </button>
     )
}
