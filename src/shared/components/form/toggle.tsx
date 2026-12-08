'use client'

import { cn } from '@/shared/lib/utils'

/** On/off switch (guide p.03 "Controls"). Renders a hidden input so it posts with the form. */
export function Toggle({
     name,
     checked,
     onChange,
     label,
     disabled = false,
}: {
     name: string
     checked: boolean
     onChange: (next: boolean) => void
     label: string
     disabled?: boolean
}) {
     return (
          <>
               <input type="hidden" name={name} value={checked ? 'on' : 'off'} />
               <button
                    type="button"
                    role="switch"
                    aria-checked={checked}
                    aria-label={label}
                    disabled={disabled}
                    onClick={() => onChange(!checked)}
                    className={cn(
                         'relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors duration-120 outline-none focus-visible:ring-3 focus-visible:ring-brand-300 disabled:cursor-not-allowed disabled:opacity-50',
                         checked ? 'bg-brand-700' : 'bg-line',
                    )}
               >
                    <span
                         className={cn(
                              'inline-block size-5 rounded-full bg-white shadow transition-transform duration-120',
                              checked ? 'translate-x-6' : 'translate-x-1',
                         )}
                    />
               </button>
          </>
     )
}
