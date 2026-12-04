'use client'

import { Sigma } from 'lucide-react'
import { useSyncExternalStore } from 'react'

import { useTranslations } from '@/i18n/client'
import { formatMoney, localizeDigits } from '@/shared/i18n/format'
import { cn } from '@/shared/lib/utils'

import type { PaymentMethod } from '../../collections/payments/constants'

/** On / off is remembered on this device */
const KEY = 'tok-paid-today-totals'
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
     listeners.add(listener)
     window.addEventListener('storage', listener)
     return () => {
          listeners.delete(listener)
          window.removeEventListener('storage', listener)
     }
}
const isOn = () => window.localStorage.getItem(KEY) === '1'
const setOn = (on: boolean) => {
     window.localStorage.setItem(KEY, on ? '1' : '0')
     for (const listener of listeners) listener()
}

export type PaidTotals = {
     invoices: number
     collected: number
     refunded: number
     byMethod: { method: PaymentMethod; total: number }[]
}

const money = (v: number) => formatMoney(v, 'USD', { cents: true })

/**
 * Paid today's header (decided 2026-12-04): the title and an **Auto total** switch. On → a bar
 * with today's invoices, collected, refunded, net and each method's total; off → as before.
 */
export function PaidTodayHeader({ title, totals }: { title: string; totals: PaidTotals }) {
     const { m, locale } = useTranslations('billing')
     const on = useSyncExternalStore(subscribe, isOn, () => false)
     const items = [
          { label: m.desk.invoices, value: localizeDigits(totals.invoices, locale) },
          { label: m.ledger.collected, value: money(totals.collected) },
          ...(totals.refunded > 0
               ? [{ label: m.ledger.refunded, value: `−${money(totals.refunded)}` }]
               : []),
          {
               label: m.ledger.net,
               value: money(Math.round((totals.collected - totals.refunded) * 100) / 100),
               strong: true,
          },
          ...totals.byMethod.map((x) => ({ label: m.methods[x.method], value: money(x.total) })),
     ]
     return (
          <>
               <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-2">
                    <h2 id="paid-today" className="font-semibold text-ink">
                         {title}
                    </h2>
                    <button
                         type="button"
                         aria-pressed={on}
                         onClick={() => setOn(!on)}
                         className={cn(
                              'inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-sm font-semibold outline-none focus-visible:ring-3 focus-visible:ring-brand-300',
                              on
                                   ? 'border-brand-700 bg-brand-50 text-brand-700'
                                   : 'border-line text-ink hover:bg-paper',
                         )}
                    >
                         <Sigma aria-hidden className="size-4" />
                         {m.desk.autoTotal}
                    </button>
               </div>
               {on && (
                    <dl
                         aria-label={m.desk.autoTotal}
                         className="flex flex-wrap items-baseline gap-x-6 gap-y-2 border-b border-line bg-brand-50 px-4 py-3 text-sm"
                    >
                         {items.map(({ label, value, strong }) => (
                              <div
                                   key={label}
                                   className={cn(
                                        'flex items-baseline gap-1.5',
                                        // Net: what the day brought in, on its own white chip
                                        strong && 'rounded-lg bg-white px-2.5 py-1 shadow-sm',
                                   )}
                              >
                                   <dt className="text-xs text-ink-3">{label}</dt>
                                   <dd
                                        className={cn(
                                             'tabular',
                                             strong ? 'text-base font-bold text-ink' : 'text-ink-2',
                                        )}
                                   >
                                        {value}
                                   </dd>
                              </div>
                         ))}
                    </dl>
               )}
          </>
     )
}
