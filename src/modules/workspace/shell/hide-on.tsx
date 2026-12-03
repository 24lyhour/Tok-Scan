'use client'

import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'

/**
 * Leaves `children` out on these pages (and below them) — e.g. the help chat on the POS register,
 * whose bottom-right corner holds Charge / Send to kitchen.
 */
export function HideOn({ paths, children }: { paths: readonly string[]; children: ReactNode }) {
     const pathname = usePathname()
     return paths.some((p) => pathname === p || pathname.startsWith(`${p}/`)) ? null : children
}
