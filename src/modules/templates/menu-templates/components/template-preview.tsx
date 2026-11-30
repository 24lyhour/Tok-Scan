import { Plus } from 'lucide-react'

import type { TemplatesContent } from '@/i18n/messages'
import { cn } from '@/shared/lib/utils'

import { templateFontVariables } from '../fonts'
import type { MenuTemplate } from '../registry'
import { templateStyle } from '../theme'
import { DishPlaceholder, HeroBackdrop } from './placeholders'

/** Text and spacing per preview size: a small card in the grid, or a phone-sized preview */
const SIZES = {
     sm: {
          frame: 'rounded-[22px]',
          hero: 'px-3 pt-4 pb-3',
          title: 'text-[0.95rem]',
          table: 'text-[0.6rem]',
          chips: 'gap-1 px-3 py-2',
          chip: 'px-2 py-0.5 text-[0.55rem]',
          grid: 'px-3 pb-3 gap-2',
          name: 'text-[0.62rem]',
          note: 'text-[0.5rem]',
          price: 'text-[0.6rem]',
          add: 'size-3.5',
          addIcon: 'size-2.5',
          placeholder: 'xs',
          thumb: 'size-9',
          pad: 'p-1.5',
          dishes: 2,
     },
     lg: {
          frame: 'rounded-[32px]',
          hero: 'px-5 pt-7 pb-5',
          title: 'text-2xl',
          table: 'text-sm',
          chips: 'gap-2 px-5 py-3',
          chip: 'px-3 py-1 text-xs',
          grid: 'px-5 pb-6 gap-3',
          name: 'text-sm',
          note: 'text-xs',
          price: 'text-sm',
          add: 'size-7',
          addIcon: 'size-4',
          placeholder: 'sm',
          thumb: 'size-16',
          pad: 'p-3',
          dishes: 4,
     },
} as const

/**
 * A template shown with sample content: welcome hero, category chips and dishes in the template's
 * layout (list / cards / editorial). `size="sm"`: the card in the picker · `size="lg"`: the
 * phone-sized Preview. Colours and fonts come only from the template's CSS variables — the real
 * guest menu uses the same ones.
 */
export function TemplatePreview({
     template,
     sample,
     size = 'sm',
     className,
}: {
     template: MenuTemplate
     sample: TemplatesContent['sample']
     size?: keyof typeof SIZES
     className?: string
}) {
     const s = SIZES[size]
     const cards = template.layout !== 'list'
     return (
          <div
               aria-hidden
               style={templateStyle(template)}
               className={cn(
                    'overflow-hidden border border-black/10 bg-(--tpl-bg) text-(--tpl-text) shadow-sm',
                    // Fonts travel with the preview, so it works anywhere (also inside a modal portal)
                    templateFontVariables,
                    s.frame,
                    className,
               )}
          >
               <div
                    className={cn(
                         'relative overflow-hidden bg-(--tpl-hero) text-(--tpl-on-hero)',
                         s.hero,
                    )}
               >
                    <HeroBackdrop />
                    <p
                         className={cn(
                              'relative leading-tight font-semibold [font-family:var(--tpl-heading)]',
                              s.title,
                         )}
                    >
                         {sample.restaurant}
                    </p>
                    <p className={cn('relative mt-0.5 opacity-80', s.table)}>{sample.table}</p>
               </div>
               <div className={cn('flex overflow-hidden', s.chips)}>
                    {sample.categories.map((c, i) => (
                         <span
                              key={c}
                              className={cn(
                                   'shrink-0 rounded-full font-semibold',
                                   s.chip,
                                   i === 0
                                        ? 'bg-(--tpl-accent) text-(--tpl-on-accent)'
                                        : 'border border-(--tpl-border) text-(--tpl-muted)',
                              )}
                         >
                              {c}
                         </span>
                    ))}
               </div>
               <div className={cn(s.grid, cards ? 'grid grid-cols-2' : 'flex flex-col')}>
                    {sample.dishes.slice(0, s.dishes).map((d) => (
                         <div
                              key={d.name}
                              className={cn(
                                   'overflow-hidden rounded-(--tpl-radius) border border-(--tpl-border) bg-(--tpl-surface) shadow-(--tpl-card-shadow)',
                                   !cards && cn('flex items-center gap-3', s.pad),
                              )}
                         >
                              <div
                                   className={cn(
                                        'flex items-center justify-center overflow-hidden',
                                        cards
                                             ? template.layout === 'editorial'
                                                  ? 'aspect-[4/3]'
                                                  : 'aspect-square'
                                             : cn('shrink-0 rounded-lg', s.thumb),
                                   )}
                              >
                                   <DishPlaceholder size={s.placeholder} />
                              </div>
                              <div className={cn('min-w-0 flex-1', cards && s.pad)}>
                                   <p
                                        className={cn(
                                             'truncate font-semibold [font-family:var(--tpl-heading)]',
                                             s.name,
                                        )}
                                   >
                                        {d.name}
                                   </p>
                                   <p className={cn('truncate text-(--tpl-muted)', s.note)}>
                                        {d.note}
                                   </p>
                                   <div className="mt-1 flex items-center justify-between">
                                        <span className={cn('tabular font-semibold', s.price)}>
                                             {d.price}
                                        </span>
                                        <span
                                             className={cn(
                                                  'flex items-center justify-center rounded-full bg-(--tpl-accent) text-(--tpl-on-accent)',
                                                  s.add,
                                             )}
                                        >
                                             <Plus className={s.addIcon} />
                                        </span>
                                   </div>
                              </div>
                         </div>
                    ))}
               </div>
          </div>
     )
}
