'use client'

import { Minus, Plus } from 'lucide-react'
import { useState } from 'react'

import type { MenuDish } from '@/modules/catalog/rules'
import { useTranslations } from '@/i18n/client'
import { inputClass } from '@/shared/components/form'
import { ModalBody, ModalFooter, TokScanModal } from '@/shared/components/tok-scan-modal'
import { formatMoney, interpolate } from '@/shared/i18n/format'
import { pickText } from '@/shared/i18n/translated-text'
import { cn } from '@/shared/lib/utils'

import { ORDER_LIMITS } from '../../collections/orders/constants'
import { type CartChoice, useCart } from './cart'

/**
 * A dish's options before adding it (guide S03): portion (choose 1), add-ons (choose any),
 * special instructions, quantity — "Add to cart · $14.00" with the live price. On the POS
 * (`staff`): a centred dialog, "Add to order · $14.00".
 */
export function DishSheet({
     dish,
     isOpen,
     onOpenChange,
     onAdded,
     staff = false,
}: {
     dish: MenuDish
     /** The POS order pad (a desktop dialog, staff wording) */
     staff?: boolean
     isOpen: boolean
     onOpenChange: (open: boolean) => void
     onAdded: () => void
}) {
     const { m, locale } = useTranslations('ordering')
     const copy = m.guest
     const cart = useCart()
     // Required single groups start on their first choice
     const [choices, setChoices] = useState<CartChoice[]>(() =>
          dish.optionGroups.flatMap((g, i) =>
               g.type === 'single' && g.required ? [{ group: i, choice: 0 }] : [],
          ),
     )
     const [quantity, setQuantity] = useState(1)
     const [note, setNote] = useState('')

     const picked = (group: number, choice: number) =>
          choices.some((c) => c.group === group && c.choice === choice)
     const pick = (group: number, choice: number, single: boolean, required: boolean) =>
          setChoices((all) => {
               if (single) {
                    // Tap the chosen one again to clear an optional single choice
                    if (!required && picked(group, choice))
                         return all.filter((c) => c.group !== group)
                    return [...all.filter((c) => c.group !== group), { group, choice }]
               }
               return picked(group, choice)
                    ? all.filter((c) => !(c.group === group && c.choice === choice))
                    : [...all, { group, choice }]
          })

     const unitPrice =
          dish.price +
          choices.reduce(
               (sum, c) => sum + (dish.optionGroups[c.group]?.choices[c.choice]?.priceDelta ?? 0),
               0,
          )
     const name = pickText(dish.name, locale)

     const add = (close: () => void) => {
          cart.add({
               dish: dish.id,
               name: dish.name,
               optionNames: choices.flatMap((c) => {
                    const choice = dish.optionGroups[c.group]?.choices[c.choice]
                    return choice ? [choice.name] : []
               }),
               choices: [...choices].sort((a, b) => a.group - b.group || a.choice - b.choice),
               unitPrice,
               quantity,
               note: note.trim(),
          })
          close()
          onAdded()
     }

     return (
          <TokScanModal
               title={name}
               description={pickText(dish.description, locale) || undefined}
               placement={staff ? 'center' : 'bottom'}
               size={staff ? 'md' : undefined}
               height="auto"
               isOpen={isOpen}
               onOpenChange={onOpenChange}
          >
               {(close) => (
                    <>
                         <ModalBody className="space-y-5 pb-4">
                              {dish.optionGroups.map((group, g) => {
                                   const single = group.type === 'single'
                                   return (
                                        <fieldset key={g}>
                                             <legend className="flex w-full items-center justify-between text-sm font-semibold text-ink">
                                                  {pickText(group.name, locale)}
                                                  <span className="text-xs font-medium text-ink-2">
                                                       {single ? copy.chooseOne : copy.chooseAny} ·{' '}
                                                       {group.required
                                                            ? copy.required
                                                            : copy.optional}
                                                  </span>
                                             </legend>
                                             <div className="mt-2 divide-y divide-line rounded-xl border border-line">
                                                  {group.choices.map((choice, c) => (
                                                       <label
                                                            key={c}
                                                            className="flex cursor-pointer items-center gap-3 px-3 py-3 text-sm"
                                                       >
                                                            <input
                                                                 type={
                                                                      single ? 'radio' : 'checkbox'
                                                                 }
                                                                 name={`group-${g}`}
                                                                 checked={picked(g, c)}
                                                                 onChange={() =>
                                                                      pick(
                                                                           g,
                                                                           c,
                                                                           single,
                                                                           group.required,
                                                                      )
                                                                 }
                                                                 className="size-4 accent-brand-700"
                                                            />
                                                            <span className="flex-1 text-ink">
                                                                 {pickText(choice.name, locale)}
                                                            </span>
                                                            {choice.priceDelta > 0 && (
                                                                 <span className="tabular text-ink-2">
                                                                      +
                                                                      {formatMoney(
                                                                           choice.priceDelta,
                                                                      )}
                                                                 </span>
                                                            )}
                                                       </label>
                                                  ))}
                                             </div>
                                        </fieldset>
                                   )
                              })}
                              <label className="block text-sm font-semibold text-ink">
                                   {copy.instructions}
                                   <textarea
                                        value={note}
                                        onChange={(e) => setNote(e.target.value)}
                                        maxLength={ORDER_LIMITS.lineNote}
                                        rows={2}
                                        placeholder={copy.instructionsPlaceholder}
                                        className={cn(inputClass, 'mt-2 h-auto py-2.5 font-normal')}
                                   />
                              </label>
                         </ModalBody>
                         <ModalFooter>
                              <div className="flex w-full items-center gap-3">
                                   <div className="flex items-center rounded-xl border border-line">
                                        <button
                                             type="button"
                                             aria-label={copy.fewer}
                                             disabled={quantity <= 1}
                                             onClick={() => setQuantity((q) => q - 1)}
                                             className="flex size-11 items-center justify-center text-ink disabled:opacity-40"
                                        >
                                             <Minus aria-hidden className="size-4" />
                                        </button>
                                        <span className="tabular w-6 text-center font-semibold">
                                             {quantity}
                                        </span>
                                        <button
                                             type="button"
                                             aria-label={copy.more}
                                             disabled={quantity >= ORDER_LIMITS.quantity}
                                             onClick={() => setQuantity((q) => q + 1)}
                                             className="flex size-11 items-center justify-center text-ink disabled:opacity-40"
                                        >
                                             <Plus aria-hidden className="size-4" />
                                        </button>
                                   </div>
                                   <button
                                        type="button"
                                        onClick={() => add(close)}
                                        className="h-11 flex-1 rounded-xl bg-saffron-500 px-4 text-sm font-semibold text-ink hover:bg-saffron-600"
                                   >
                                        {interpolate(staff ? m.pad.addToOrder : copy.addToCart, {
                                             price: formatMoney(unitPrice * quantity),
                                        })}
                                   </button>
                              </div>
                         </ModalFooter>
                    </>
               )}
          </TokScanModal>
     )
}
