'use client'

import { useEffect, useRef, useState } from 'react'

import { cn } from '@/shared/lib/utils'

import { categorySectionId } from './category-section'

/**
 * The guest menu's sticky category chips: the chip of the category in view is filled (the template's
 * accent). It follows a tap at once, then the scroll — the last section whose top has passed under
 * the chips (a tapped short last section stays while in view) — and the chip row scrolls sideways to keep it in sight. Works on the guest page (the
 * window scrolls) and in the owner's preview (a box scrolls): scroll events are caught at the
 * document in the capture phase.
 */
export function CategoryChips({
     categories,
     label,
}: {
     categories: { id: number; name: string }[]
     label: string
}) {
     const [active, setActive] = useState(categories[0]?.id ?? null)
     const nav = useRef<HTMLElement>(null)
     /** After a tap, the smooth scroll passes other sections: keep the tapped one until it ends */
     const tapped = useRef<{ id: number; until: number } | null>(null)

     useEffect(() => {
          const ids = categories.map((c) => c.id)
          let frame = 0
          const update = () => {
               frame = 0
               const bar = nav.current
               if (!bar) return
               const t = tapped.current
               if (t && Date.now() < t.until) return
               const line = bar.getBoundingClientRect().bottom + 8
               let current = ids[0] ?? null
               for (const id of ids) {
                    const section = document.getElementById(categorySectionId(id))
                    if (section && section.getBoundingClientRect().top <= line) current = id
               }
               // A short last category can't scroll up to the chips: the tapped one stays while
               // its section is still in view below them
               if (t && current !== null && ids.indexOf(current) < ids.indexOf(t.id)) {
                    const top = document
                         .getElementById(categorySectionId(t.id))
                         ?.getBoundingClientRect().top
                    if (top !== undefined && top > line && top < window.innerHeight) return
               }
               tapped.current = null
               setActive(current)
          }
          const onScroll = () => {
               if (!frame) frame = requestAnimationFrame(update)
          }
          document.addEventListener('scroll', onScroll, { capture: true, passive: true })
          update()
          return () => {
               document.removeEventListener('scroll', onScroll, { capture: true })
               if (frame) cancelAnimationFrame(frame)
          }
     }, [categories])

     // Keep the active chip in sight in the row (sideways only — never moves the page)
     useEffect(() => {
          const bar = nav.current
          const chip = bar?.querySelector<HTMLElement>(`[data-category="${active}"]`)
          if (!bar || !chip) return
          const left = chip.offsetLeft - bar.offsetLeft
          if (left < bar.scrollLeft || left + chip.offsetWidth > bar.scrollLeft + bar.clientWidth) {
               bar.scrollTo({ left: left - 20, behavior: 'smooth' })
          }
     }, [active])

     return (
          <nav
               ref={nav}
               aria-label={label}
               className="sticky top-0 z-10 flex gap-2 overflow-x-auto border-b border-(--tpl-border) bg-(--tpl-bg)/95 px-5 py-3 backdrop-blur"
          >
               {categories.map((c) => {
                    const on = c.id === active
                    return (
                         <a
                              key={c.id}
                              href={`#${categorySectionId(c.id)}`}
                              data-category={c.id}
                              aria-current={on ? 'true' : undefined}
                              onClick={() => {
                                   tapped.current = { id: c.id, until: Date.now() + 900 }
                                   setActive(c.id)
                              }}
                              className={cn(
                                   'shrink-0 rounded-full px-4 py-1.5 text-sm font-semibold whitespace-nowrap transition-colors',
                                   on
                                        ? 'bg-(--tpl-accent) text-(--tpl-on-accent)'
                                        : 'border border-(--tpl-border) text-(--tpl-muted) hover:text-(--tpl-text)',
                              )}
                         >
                              {c.name}
                         </a>
                    )
               })}
          </nav>
     )
}
