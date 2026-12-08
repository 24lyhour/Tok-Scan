'use client'

import { type LucideIcon, Smartphone, Store } from 'lucide-react'
import Link from 'next/link'
import { useState, useTransition } from 'react'

import { useTranslations } from '@/i18n/client'
import { Toggle } from '@/shared/components/form'
import { CARD_SCHEMES, PAYMENT_LOGOS, PaymentMethodTile } from '@/shared/components/payment'
import { toast } from '@/shared/components/toast'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { cn } from '@/shared/lib/utils'

import {
     GUEST_PAY_METHODS,
     type GuestPayMethod,
     isOnlinePayMethod,
} from '../collections/payment-methods/constants'
import { GUEST_PAY_ICONS, GUEST_PAY_LOGOS } from '../logic/guest-pay-options'
import { PAY_CHANNELS, type PayChannel, type PaySwitches } from '../logic/guest-payments'
import { setPaymentSwitch } from './actions'

const CHANNEL_ICONS: Record<PayChannel, LucideIcon> = { guest: Smartphone, pos: Store }

/** One row: the method, then a column per place it can be used */
const ROW = 'gap-3 px-5 sm:grid-cols-[minmax(0,1fr)_9rem_9rem] sm:items-center sm:gap-4'

/**
 * Payments (sidebar, decided 2026-12-08) — one row per method with ABA's logo tiles (ABA KHQR,
 * Credit/Debit Card, Cash) and a column per place it can be used: **Guest menu** (the guest's
 * bill, from the table QR) and **POS** (the cashier), each switched the moment it is flipped. Cash / card for
 * guests need it on the POS (flipping one may flip the other: the saved switches come back).
 * ABA KHQR for guests also needs ABA PayWay (Settings → Payments).
 */
export function GuestPaymentsGrid({
     switches,
     abaOn,
     names,
     canEdit,
}: {
     switches: PaySwitches
     /** ABA PayWay is switched on for guests */
     abaOn: boolean
     /** The methods' names, as guests see them */
     names: Record<GuestPayMethod, string>
     canEdit: boolean
}) {
     const { m } = useTranslations('paymentMethods')
     const common = useTranslations('common').m
     const copy = m.guests
     const [state, setState] = useState(switches)
     const [saving, startSave] = useTransition()

     const flip = (channel: PayChannel, method: GuestPayMethod, on: boolean) => {
          const before = state
          setState((s) => ({ ...s, [channel]: { ...s[channel], [method]: on } }))
          startSave(async () => {
               const result = await setPaymentSwitch({ channel, method, on })
               if (!result.ok) {
                    setState(before)
                    toast.error(m.errors[result.error])
               } else {
                    setState(result.switches)
                    toast.success(common.states.saved)
               }
          })
     }

     const switchFor = (channel: PayChannel, method: GuestPayMethod) => (
          <Toggle
               name={`${channel}-${method}`}
               checked={state[channel][method]}
               onChange={(next) => flip(channel, method, next)}
               label={`${names[method]} · ${copy.channels[channel]}`}
               disabled={!canEdit || saving}
          />
     )

     return (
          <div className="overflow-hidden rounded-3xl border border-line bg-white shadow-card">
               {/* Column heads (wide screens): where each method can be used */}
               <div
                    aria-hidden
                    className={cn(ROW, 'hidden border-b border-line bg-paper py-3 sm:grid')}
               >
                    <span />
                    {PAY_CHANNELS.map((channel) => {
                         const Icon = CHANNEL_ICONS[channel]
                         return (
                              <span key={channel} className="text-center">
                                   <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink">
                                        <Icon className="size-4 text-ink-3" />
                                        {copy.channels[channel]}
                                   </span>
                                   <span className="block text-xs text-ink-3">
                                        {copy.channelHints[channel]}
                                   </span>
                              </span>
                         )
                    })}
               </div>
               <ul className="divide-y divide-line">
                    {GUEST_PAY_METHODS.map((method) => {
                         const blocked = isOnlinePayMethod(method) && !abaOn
                         return (
                              <li key={method} className={cn(ROW, 'grid py-4')}>
                                   <div className="flex min-w-0 items-start gap-4">
                                        <PaymentMethodTile
                                             logo={GUEST_PAY_LOGOS[method]}
                                             icon={GUEST_PAY_ICONS[method]}
                                             className="size-12 shrink-0"
                                        />
                                        <div className="min-w-0">
                                             <p className="font-semibold text-ink">
                                                  {names[method]}
                                             </p>
                                             <p className="text-sm text-ink-2">
                                                  {copy.hints[method]}
                                             </p>
                                             {method === 'card' && (
                                                  // eslint-disable-next-line @next/next/no-img-element -- a tiny static SVG from /public
                                                  <img
                                                       src={PAYMENT_LOGOS.cardSchemes}
                                                       alt={CARD_SCHEMES}
                                                       width={108}
                                                       height={14}
                                                       className="mt-1.5 h-3.5 w-auto"
                                                  />
                                             )}
                                             {blocked && (
                                                  <p className="mt-1.5 text-xs text-ink-2">
                                                       {copy.needsAba}{' '}
                                                       <Link
                                                            href={APP_ROUTES.settingsPayments}
                                                            className="font-semibold text-brand-700 underline underline-offset-2"
                                                       >
                                                            {copy.setUpAba}
                                                       </Link>
                                                  </p>
                                             )}
                                        </div>
                                   </div>
                                   {PAY_CHANNELS.map((channel) => (
                                        <div
                                             key={channel}
                                             className="flex items-center justify-between gap-3 rounded-xl bg-paper px-3 py-2 sm:justify-center sm:bg-transparent sm:p-0"
                                        >
                                             {/* Narrow screens: the column head beside it */}
                                             <span className="text-sm font-medium text-ink sm:hidden">
                                                  {copy.channels[channel]}
                                             </span>
                                             {switchFor(channel, method)}
                                        </div>
                                   ))}
                              </li>
                         )
                    })}
               </ul>
          </div>
     )
}
