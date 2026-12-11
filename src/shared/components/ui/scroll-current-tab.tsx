'use client'

import { useEffect, useRef } from 'react'

/**
 * Inside a tab bar that scrolls sideways (phones, many tabs): brings the current tab into view, so
 * a section at the end of the bar is never hidden off the edge. Renders nothing visible.
 */
export function ScrollCurrentTab() {
     const ref = useRef<HTMLSpanElement>(null)
     useEffect(() => {
          const bar = ref.current?.parentElement
          const current = bar?.querySelector<HTMLElement>('[aria-current="page"]')
          if (!bar || !current) return
          const left = current.offsetLeft - (bar.clientWidth - current.offsetWidth) / 2
          bar.scrollTo({ left: Math.max(0, left) })
     }, [])
     return <span ref={ref} hidden />
}
