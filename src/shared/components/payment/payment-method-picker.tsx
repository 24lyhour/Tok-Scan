'use client'

import { Check, ChevronRight, Loader2, Lock, type LucideIcon } from 'lucide-react'
import { useId, useState } from 'react'

import { cn } from '@/shared/lib/utils'

import { PaymentMethodTile } from './payment-method-tile'

/** One way to pay, as the picker shows it */
export type PaymentMethodOption<T extends string = string> = {
     id: T
     label: string
     hint: string
     /** The tile's logo (ABA KHQR, cards); without one the icon is shown */
     logo?: string
     icon?: LucideIcon
     /** A row of brand logos shown in place of the hint (the card schemes, as ABA shows them) */
     brands?: { src: string; alt: string }
     /** A small tag next to the name ("Fastest", "Bill requested") */
     badge?: string
     /** Shown but can't be picked now */
     disabled?: boolean
}

/**
 * How to pay, in ABA PayWay's style (their merchant guideline): one floating row per method —
 * logo tile, name, one line of help (or the card logos). With `confirmLabel` (the guest's bill and
 * cart, decided 2026-12-10) a tap only chooses the row (✓, the first available one chosen to start
 * with) and the button under the list starts it — "Pay $6.70", "Call staff · pay in cash"; without,
 * a tap on a row (›) starts it at once. Reusable: it knows nothing of bills or orders; the caller
 * gives the methods, the texts and what starting does.
 */
export function PaymentMethodPicker<T extends string>({
     title,
     amountLabel,
     amount,
     options,
     onPick,
     confirmLabel,
     picking = null,
     disabled = false,
     note,
     secured,
     bare = false,
}: {
     title: string
     amountLabel?: string
     /** "$30.67" — left out while there is no amount yet */
     amount?: string | null
     options: PaymentMethodOption<T>[]
     onPick: (method: T) => void
     /** Choose first, then this button starts it: its label for the chosen method */
     confirmLabel?: (method: T) => string
     /** The method being started (its row spins; the others wait) */
     picking?: T | null
     /** Nothing can be picked (e.g. the owner's preview) */
     disabled?: boolean
     /** Under the list, e.g. why a method can't be picked yet */
     note?: string
     /** "Secured · confirmed by your bank only" */
     secured?: string
     /** Inside another card or sheet: no frame of its own */
     bare?: boolean
}) {
     const id = useId()
     const choosing = confirmLabel !== undefined
     const available = options.filter((o) => !o.disabled)
     const [chosen, setChosen] = useState<T | null>(null)
     // The guest's choice while it can still be picked, else the first available method
     const selected =
          (chosen !== null && available.some((o) => o.id === chosen) ? chosen : available[0]?.id) ??
          null
     const locked = disabled || picking !== null
     return (
          <section
               aria-labelledby={id}
               className={cn('space-y-4', !bare && 'rounded-3xl border border-line bg-white p-5')}
          >
               <div className="flex items-end justify-between gap-3">
                    <h2 id={id} className="text-lg font-bold text-ink">
                         {title}
                    </h2>
                    {amount && (
                         <p className="text-right">
                              {amountLabel && (
                                   <span className="block text-xs text-ink-3">{amountLabel}</span>
                              )}
                              <span className="tabular text-lg font-bold text-ink">{amount}</span>
                         </p>
                    )}
               </div>

               <ul
                    className="space-y-3"
                    role={choosing ? 'radiogroup' : undefined}
                    aria-labelledby={id}
               >
                    {options.map((option) => {
                         const busy = picking === option.id
                         const isChosen = choosing && selected === option.id
                         return (
                              <li key={option.id}>
                                   <button
                                        type="button"
                                        role={choosing ? 'radio' : undefined}
                                        aria-checked={choosing ? isChosen : undefined}
                                        onClick={() =>
                                             choosing ? setChosen(option.id) : onPick(option.id)
                                        }
                                        disabled={locked || option.disabled}
                                        aria-busy={busy || undefined}
                                        className={cn(
                                             'flex w-full items-center gap-4 rounded-2xl bg-white p-4 text-left shadow-card transition-shadow',
                                             busy || isChosen
                                                  ? 'ring-2 ring-saffron-500'
                                                  : 'enabled:hover:ring-1 enabled:hover:ring-line',
                                             'disabled:cursor-not-allowed',
                                             option.disabled && 'opacity-50',
                                        )}
                                   >
                                        <PaymentMethodTile
                                             logo={option.logo}
                                             icon={option.icon}
                                             className="size-12"
                                        />
                                        <span className="min-w-0 flex-1">
                                             <span className="flex flex-wrap items-center gap-x-2 text-base font-semibold text-ink">
                                                  {option.label}
                                                  {option.badge && (
                                                       <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[0.6875rem] font-semibold text-brand-800">
                                                            {option.badge}
                                                       </span>
                                                  )}
                                             </span>
                                             {/* ABA's style: the card row shows the scheme logos instead of a line of help */}
                                             {option.brands ? (
                                                  // eslint-disable-next-line @next/next/no-img-element -- a tiny static SVG from /public
                                                  <img
                                                       src={option.brands.src}
                                                       alt={option.brands.alt}
                                                       width={108}
                                                       height={14}
                                                       className="mt-1 h-4 w-auto"
                                                  />
                                             ) : (
                                                  <span className="block text-sm text-ink-3">
                                                       {option.hint}
                                                  </span>
                                             )}
                                        </span>
                                        {choosing ? (
                                             <span
                                                  aria-hidden
                                                  className={cn(
                                                       'grid size-6 shrink-0 place-items-center rounded-full border-2',
                                                       isChosen
                                                            ? 'border-saffron-500 bg-saffron-500 text-white'
                                                            : 'border-line bg-white',
                                                  )}
                                             >
                                                  {isChosen && (
                                                       <Check
                                                            className="size-3.5"
                                                            strokeWidth={3}
                                                       />
                                                  )}
                                             </span>
                                        ) : (
                                             <span
                                                  aria-hidden
                                                  className="grid size-7 shrink-0 place-items-center rounded-lg bg-paper text-ink-2"
                                             >
                                                  {busy ? (
                                                       <Loader2 className="size-4 animate-spin" />
                                                  ) : (
                                                       <ChevronRight className="size-4" />
                                                  )}
                                             </span>
                                        )}
                                   </button>
                              </li>
                         )
                    })}
               </ul>
               {note && <p className="text-xs text-ink-2">{note}</p>}
               {choosing && selected !== null && (
                    <button
                         type="button"
                         onClick={() => onPick(selected)}
                         disabled={locked}
                         aria-busy={picking !== null || undefined}
                         className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-saffron-500 text-[0.9375rem] font-semibold text-ink hover:bg-saffron-600 disabled:opacity-60"
                    >
                         {picking !== null && (
                              <Loader2 aria-hidden className="size-4 animate-spin" />
                         )}
                         {confirmLabel(selected)}
                    </button>
               )}
               {secured && (
                    <p className="flex items-center justify-center gap-1.5 text-xs text-ink-3">
                         <Lock aria-hidden className="size-3.5" />
                         {secured}
                    </p>
               )}
          </section>
     )
}
