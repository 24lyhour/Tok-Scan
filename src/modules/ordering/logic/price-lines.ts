/**
 * Price the guest's lines from the database dishes, pure: checks every dish is on the menu and
 * available, every choice exists, single-choice groups have at most one pick and required ones
 * exactly one. Returns the priced lines (with copies of names) or an error code.
 */
import type { MenuDish } from '@/modules/catalog'

import type { OrderingErrorCode } from '../validation/errors'
import type { OrderLineInput } from '../validation/order.schema'
import { lineTotal } from './totals'

export type PricedLine = {
     /** The dish (null: an offline sale's dish deleted since — kept by name) */
     product: number | null
     name: MenuDish['name']
     options: { group: MenuDish['name']; choice: MenuDish['name']; priceDelta: number }[]
     unitPrice: number
     quantity: number
     note: string
     lineTotal: number
}

export function priceLines(
     lines: readonly OrderLineInput[],
     /** The dishes on this table's menu right now, by id */
     dishes: ReadonlyMap<number, MenuDish>,
): { ok: true; lines: PricedLine[] } | { ok: false; error: OrderingErrorCode } {
     const priced: PricedLine[] = []
     for (const line of lines) {
          const dish = dishes.get(line.dish)
          if (!dish || !dish.available || dish.status !== 'active') {
               return { ok: false, error: 'dishUnavailable' }
          }
          const options: PricedLine['options'] = []
          for (const [g, group] of dish.optionGroups.entries()) {
               const picks = line.choices.filter((c) => c.group === g)
               if (group.type === 'single' && picks.length > 1)
                    return { ok: false, error: 'optionsInvalid' }
               if (group.type === 'single' && group.required && picks.length !== 1) {
                    return { ok: false, error: 'optionsInvalid' }
               }
               for (const pick of picks) {
                    const choice = group.choices[pick.choice]
                    if (!choice) return { ok: false, error: 'optionsInvalid' }
                    options.push({
                         group: group.name,
                         choice: choice.name,
                         priceDelta: choice.priceDelta,
                    })
               }
          }
          // A pick for a group the dish doesn't have
          if (line.choices.some((c) => c.group >= dish.optionGroups.length)) {
               return { ok: false, error: 'optionsInvalid' }
          }
          const unitPrice = dish.price + options.reduce((sum, o) => sum + o.priceDelta, 0)
          priced.push({
               product: dish.id,
               name: dish.name,
               options,
               unitPrice,
               quantity: line.quantity,
               note: line.note,
               lineTotal: lineTotal(unitPrice, line.quantity),
          })
     }
     return { ok: true, lines: priced }
}
