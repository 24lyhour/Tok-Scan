'use client'

import { Plus } from 'lucide-react'
import { useState } from 'react'

import type { MenuDish } from '@/modules/catalog/rules'
import { useTranslations } from '@/i18n/client'
import { toast } from '@/shared/components/toast'
import { interpolate } from '@/shared/i18n/format'
import { pickText } from '@/shared/i18n/translated-text'

import { useCart } from './cart'
import { DishSheet } from './dish-sheet'

/**
 * The + on a dish (guide S02): a dish without options goes straight into the cart; one with options
 * opens its sheet first (S03). Styled by the restaurant's template (accent colour).
 */
export function AddToCart({ dish }: { dish: MenuDish }) {
     const { m, locale } = useTranslations('ordering')
     const cart = useCart()
     const [open, setOpen] = useState(false)
     const name = pickText(dish.name, locale)
     const added = () => toast.success(interpolate(m.guest.added, { name }))

     return (
          <>
               <button
                    type="button"
                    aria-label={interpolate(m.guest.add, { name })}
                    onClick={() => {
                         if (dish.optionGroups.length > 0) return setOpen(true)
                         cart.add({
                              dish: dish.id,
                              name: dish.name,
                              optionNames: [],
                              choices: [],
                              unitPrice: dish.price,
                              quantity: 1,
                              note: '',
                         })
                         added()
                    }}
                    className="flex size-9 cursor-pointer items-center justify-center rounded-full bg-(--tpl-accent) text-(--tpl-on-accent) transition-transform active:scale-95"
               >
                    <Plus aria-hidden className="size-4" />
               </button>
               {open && <DishSheet dish={dish} isOpen onOpenChange={setOpen} onAdded={added} />}
          </>
     )
}
