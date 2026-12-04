import { ArrowDownLeft, ArrowUpRight } from 'lucide-react'

import type { BillingContent } from '@/i18n/en/billing'
import { cn } from '@/shared/lib/utils'

import type { CashCurrency } from '../../collections/cash-movements/constants'
import type { CurrencyTotals } from '../../logic/drawer'
import { type CashDirection, DIRECTION_TONE, money, signedMoney } from './drawer-ui'

/**
 * One currency's totals, one row of equal cards: float, cash sales, change given, pay ins / outs,
 * (refunds), then what it should hold. Cash coming in is green (+), cash going back out is red (−),
 * once it is not zero. Change given sits next to Cash sales with a red border only — no "−", no
 * red amount, "Already in cash sales" — since cash sales are already net of it (2026-12-04).
 */
export function DrawerLedger({
     currency,
     totals,
     sub,
     copy,
}: {
     currency: CashCurrency
     totals: CurrencyTotals
     /** Under the cash sales: how many payments */
     sub?: string
     copy: BillingContent['drawer']
}) {
     const stats: Stat[] = [
          { name: copy.floatLabel, value: totals.float },
          { name: copy.cashSales, value: totals.cashSales, notes: [sub], direction: 'in' },
          // Shown only: no direction, so never coloured nor signed (not taken off again)
          // Cash that went back out: a red border once there is some, but no "−" and no red
          // amount (it is already off the cash sales, never taken off again)
          {
               name: copy.changeGiven,
               value: totals.changeGiven,
               notes: [copy.changeGivenNote],
               outline: totals.changeGiven > 0 ? 'border-error/50' : undefined,
          },
          { name: copy.payIns, value: totals.payIns, direction: 'in' },
          { name: copy.payOuts, value: totals.payOuts, direction: 'out' },
     ]
     // Cash refunds are given in dollars
     if (currency === 'USD') {
          stats.push({ name: copy.refunds, value: totals.refunds, direction: 'out' })
     }
     const label = currency === 'USD' ? copy.dollars : copy.riel
     return (
          <div className="@container">
               <h3 className="mb-2 text-sm font-semibold text-ink">{label}</h3>
               {/* Sized by its box, not the screen: the same cards fit the page and the POS panel */}
               <dl
                    aria-label={label}
                    className={cn(
                         'tabular grid grid-cols-2 gap-3',
                         currency === 'USD'
                              ? '@3xl:grid-cols-4 @4xl:grid-cols-7'
                              : '@3xl:grid-cols-3 @4xl:grid-cols-6',
                    )}
               >
                    {stats.map(({ name, value, notes, direction, outline }) => {
                         // What it does to the drawer: + in, − out (Riel cash sales can be below
                         // zero when the change was given in Riel). Zero stays plain.
                         const flow = direction === 'in' ? value : direction === 'out' ? -value : 0
                         const way: CashDirection | null = flow > 0 ? 'in' : flow < 0 ? 'out' : null
                         const tone = way ? DIRECTION_TONE[way] : null
                         const Arrow = way === 'in' ? ArrowDownLeft : ArrowUpRight
                         return (
                              <div
                                   key={name}
                                   className={cn(
                                        'rounded-2xl border border-line px-4 py-3',
                                        tone?.card,
                                        outline,
                                   )}
                              >
                                   <dt className="flex items-center gap-1 text-xs text-ink-3">
                                        {tone && (
                                             <Arrow
                                                  aria-hidden
                                                  className={cn('size-3.5', tone.text)}
                                             />
                                        )}
                                        {name}
                                   </dt>
                                   <dd className={cn('text-lg font-semibold text-ink', tone?.text)}>
                                        {tone
                                             ? signedMoney(flow, currency)
                                             : money(value, currency)}
                                        {notes?.filter(Boolean).map((note) => (
                                             <span
                                                  key={note}
                                                  className="block text-xs font-normal text-ink-2"
                                             >
                                                  {note}
                                             </span>
                                        ))}
                                   </dd>
                              </div>
                         )
                    })}
                    {/* In the row on wide screens; its own full line when the cards wrap */}
                    <div className="col-span-full rounded-2xl bg-brand-700 px-4 py-3 text-white @4xl:col-span-1">
                         <dt className="text-xs text-white/80">{copy.expected}</dt>
                         <dd className="text-2xl font-bold">{money(totals.expected, currency)}</dd>
                    </div>
               </dl>
          </div>
     )
}

/** One card: its name, amount, the lines under it, and which way its cash goes */
type Stat = {
     name: string
     value: number
     /** Border colour only, the amount stays plain (Change given) */
     outline?: string
     notes?: (string | undefined)[]
     direction?: CashDirection
}
