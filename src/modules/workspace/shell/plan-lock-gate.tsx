'use client'

import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'

/**
 * The plan ran out (core → planLockOf): in its grace days every app page shows `banner` above it;
 * locked, every page shows `screen` instead — except the `open` pages (Plan & billing to pay it,
 * My shift to close the till), which always work so the restaurant can unlock itself.
 */
export function PlanLockGate({
     open,
     banner,
     screen,
     children,
}: {
     /** Paths (and the pages under them) that stay open */
     open: readonly string[]
     /** Grace days: the warning bar, else null */
     banner: ReactNode
     /** Locked: the lock screen, else null */
     screen: ReactNode
     children: ReactNode
}) {
     const path = usePathname()
     if (open.some((p) => path === p || path.startsWith(`${p}/`))) return children
     if (screen) return screen
     return (
          <>
               {banner}
               {children}
          </>
     )
}
