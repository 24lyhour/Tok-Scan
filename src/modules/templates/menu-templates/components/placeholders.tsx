/**
 * What a template shows when the restaurant hasn't uploaded a photo yet (or it failed to load).
 * Drawn only with the template's CSS variables, so every template gets fallbacks in its own colours.
 */
import { UtensilsCrossed } from 'lucide-react'

import { initials } from '@/shared/lib/initials'
import { cn } from '@/shared/lib/utils'

/** A faint dot grid in the current text colour */
function Dots({ className }: { className?: string }) {
     return (
          <span
               aria-hidden
               className={cn(
                    'pointer-events-none absolute inset-0 bg-[radial-gradient(currentColor_1px,transparent_1.5px)] bg-size-[14px_14px]',
                    className,
               )}
          />
     )
}

/** Hero without a cover photo: a soft accent glow and dots on the hero colour */
export function HeroBackdrop() {
     return (
          <>
               <span
                    aria-hidden
                    className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full bg-(--tpl-accent) opacity-25 blur-3xl"
               />
               <span
                    aria-hidden
                    className="pointer-events-none absolute -bottom-28 -left-20 size-60 rounded-full bg-(--tpl-accent) opacity-15 blur-3xl"
               />
               <Dots className="text-(--tpl-on-hero) opacity-[0.07]" />
          </>
     )
}

/** Logo without a logo: the restaurant's initials on the accent colour, in the heading font */
export function Monogram({ name, className }: { name: string; className?: string }) {
     return (
          <span
               aria-hidden
               className={cn(
                    'flex items-center justify-center bg-(--tpl-accent) font-semibold text-(--tpl-on-accent) [font-family:var(--tpl-heading)]',
                    className,
               )}
          >
               {initials(name, '·')}
          </span>
     )
}

const DISH_ICON = {
     /** The tiny phones in the template picker */
     xs: { badge: 'p-1', icon: 'size-2.5' },
     /** List thumbnails, the big preview phone */
     sm: { badge: 'p-2', icon: 'size-4' },
     /** Card and editorial photos */
     md: { badge: 'p-3.5', icon: 'size-6' },
} as const

/** Dish without a photo: an accent-tinted panel with dots and a plate icon */
export function DishPlaceholder({
     size = 'md',
     className,
}: {
     size?: keyof typeof DISH_ICON
     className?: string
}) {
     const s = DISH_ICON[size]
     return (
          <span
               aria-hidden
               className={cn(
                    'relative flex size-full items-center justify-center overflow-hidden bg-[color-mix(in_oklab,var(--tpl-accent)_14%,var(--tpl-surface))] text-(--tpl-accent)',
                    className,
               )}
          >
               <Dots className="opacity-20" />
               <span className={cn('relative rounded-full bg-(--tpl-surface) shadow-sm', s.badge)}>
                    <UtensilsCrossed className={s.icon} />
               </span>
          </span>
     )
}
