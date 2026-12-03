'use client'

import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from 'react'

/**
 * The POS page frame: `head` (tabs, cash drawer, tables strip) stays at the top while the dishes
 * scroll. Its height is shared as `--register-top`, so the register's search, categories and ticket
 * stick just under it (the strip can change height as tables open and close).
 */
export function PosFrame({ head, children }: { head: ReactNode; children: ReactNode }) {
     const ref = useRef<HTMLDivElement>(null)
     const [height, setHeight] = useState(0)
     useEffect(() => {
          const el = ref.current
          if (!el) return
          const observer = new ResizeObserver(() => setHeight(el.offsetHeight))
          observer.observe(el)
          return () => observer.disconnect()
     }, [])
     return (
          <div style={{ '--register-top': `${height}px` } as CSSProperties} className="space-y-4">
               <div
                    ref={ref}
                    // Under the phone header (3.5 rem); at the very top on a desktop
                    className="sticky top-14 z-30 -mx-4 space-y-3 bg-paper px-4 pb-3 sm:-mx-6 sm:px-6 lg:top-0"
               >
                    {head}
               </div>
               {children}
          </div>
     )
}
