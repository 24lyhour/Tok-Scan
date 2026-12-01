import type { ReactNode } from 'react'

import { ShellFrame } from './shell-frame'

/**
 * Page frame: sidebar column + (top bar, content). Shared by the restaurant app and the console.
 * `collapsed`: the sidebar's saved state — read it on the server with `sidebarCollapsed()`
 * (`@/shared/components/shell/server`), so the first paint already has the right width.
 */
export function ShellLayout({
     sidebar,
     topbar,
     collapsed = false,
     children,
}: {
     sidebar: ReactNode
     topbar: ReactNode
     collapsed?: boolean
     children: ReactNode
}) {
     return (
          <ShellFrame initialCollapsed={collapsed} sidebar={sidebar} topbar={topbar}>
               {children}
          </ShellFrame>
     )
}
