'use client'

import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from 'react'

import { cn } from '@/shared/lib/utils'

import { SIDEBAR_COOKIE } from './sidebar-cookie'

type ShellState = { collapsed: boolean; toggle: () => void }

const ShellContext = createContext<ShellState>({ collapsed: false, toggle: () => {} })

/** Whether the desktop sidebar is collapsed to icons, and how to switch it */
export const useShell = () => useContext(ShellContext)

/**
 * The page frame's moving part: sidebar column (full 16.5rem, or 4.5rem icons when collapsed) +
 * top bar + content. The choice is kept in a cookie for a year; Ctrl/⌘ + B switches it too.
 * Phones always use the drawer (never collapsed).
 */
export function ShellFrame({
     initialCollapsed,
     sidebar,
     topbar,
     children,
}: {
     initialCollapsed: boolean
     sidebar: ReactNode
     topbar: ReactNode
     children: ReactNode
}) {
     const [collapsed, setCollapsed] = useState(initialCollapsed)
     const state = useMemo<ShellState>(
          () => ({
               collapsed,
               toggle: () =>
                    setCollapsed((c) => {
                         document.cookie = `${SIDEBAR_COOKIE}=${c ? 'open' : 'collapsed'}; path=/; max-age=31536000; samesite=lax`
                         return !c
                    }),
          }),
          [collapsed],
     )

     useEffect(() => {
          const onKey = (e: KeyboardEvent) => {
               if (
                    (e.metaKey || e.ctrlKey) &&
                    !e.altKey &&
                    !e.shiftKey &&
                    e.key.toLowerCase() === 'b'
               ) {
                    e.preventDefault()
                    state.toggle()
               }
          }
          window.addEventListener('keydown', onKey)
          return () => window.removeEventListener('keydown', onKey)
     }, [state])

     return (
          <ShellContext.Provider value={state}>
               <div
                    className={cn(
                         'min-h-dvh bg-paper lg:grid lg:transition-[grid-template-columns] lg:duration-200',
                         collapsed
                              ? 'lg:grid-cols-[4.5rem_minmax(0,1fr)]'
                              : 'lg:grid-cols-[16.5rem_minmax(0,1fr)]',
                    )}
               >
                    {sidebar}
                    <div className="flex min-w-0 flex-col">
                         {topbar}
                         <main id="main" className="flex-1 p-4 sm:p-6">
                              {children}
                         </main>
                    </div>
               </div>
          </ShellContext.Provider>
     )
}
