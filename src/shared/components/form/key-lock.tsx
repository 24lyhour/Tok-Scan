import { CircleDashed, Lock, LockOpen } from 'lucide-react'

import { cn } from '@/shared/lib/utils'

/**
 * Saved payment keys are LOCKED (decided 2026-12-07): shown read-only, changed only after "Unlock
 * to change" — a wrong merchant ID would send payments nowhere. Used by a restaurant's ABA setup
 * (Settings → Payments) and tok-scan's own (console → Payment gateways).
 */

/** The padlock inside a locked box (the box needs `relative` around it and `pr-10`) */
export function FieldLock() {
     return (
          <Lock
               aria-hidden
               className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-ink-3"
          />
     )
}

/** Where the keys stand, always shown: not set up yet · 🔒 locked · 🔓 unlocked (being changed) */
export function LockState({
     state,
     copy,
}: {
     state: 'new' | 'locked' | 'unlocked'
     copy: { stateNew: string; stateLocked: string; stateUnlocked: string }
}) {
     const look = {
          new: { icon: CircleDashed, label: copy.stateNew, className: 'bg-paper text-ink-2' },
          locked: { icon: Lock, label: copy.stateLocked, className: 'bg-brand-50 text-brand-800' },
          unlocked: {
               icon: LockOpen,
               label: copy.stateUnlocked,
               className: 'bg-saffron-50 text-ink',
          },
     }[state]
     const Icon = look.icon
     return (
          <p
               role="status"
               className={cn(
                    'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold',
                    look.className,
               )}
          >
               <Icon aria-hidden className="size-3.5" />
               {look.label}
          </p>
     )
}
