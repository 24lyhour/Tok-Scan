'use client'

import { Landmark, RefreshCw } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { useTranslations } from '@/i18n/client'
import { SettingsSection } from '@/modules/settings/rules'
import { Toggle } from '@/shared/components/form'
import { PAYMENT_LOGOS, PaymentMethodTile } from '@/shared/components/payment'
import { toast } from '@/shared/components/toast'
import { interpolate } from '@/shared/i18n/format'

import type { PlanMethods, PlanOnlineMethod } from '../../logic/pay-methods'
import { setGatewayMethod } from './actions'

const ROWS: { method: PlanOnlineMethod; logo?: string }[] = [
     { method: 'khqr', logo: PAYMENT_LOGOS.abaKhqr },
     { method: 'abaPay', logo: PAYMENT_LOGOS.abaPay },
     { method: 'cards', logo: PAYMENT_LOGOS.cards },
     { method: 'autoRenew' },
]

/**
 * Console → Payment methods: each way restaurants can pay their plan, on / off for all of them
 * (ABA enables each on tok-scan's merchant account separately — switch off one it hasn't). Off:
 * hidden on Plan & billing and refused by the server. Bank transfer is always offered.
 */
export function GatewayMethods({
     methods,
     active,
}: {
     /** The switches as saved */
     methods: PlanMethods
     /** Online payment on (Connection): else owners see bank transfer only */
     active: boolean
}) {
     const { m } = useTranslations('subscriptions')
     const copy = m.gateway
     const router = useRouter()
     const [on, setOn] = useState(methods)
     const [saving, startSave] = useTransition()
     // Auto-renew saves a card or an ABA account: nothing to save it on without either
     const noSaving = !on.cards && !on.abaPay

     const flip = (method: PlanOnlineMethod, value: boolean) => {
          setOn((prev) => ({ ...prev, [method]: value }))
          startSave(async () => {
               const result = await setGatewayMethod({ method, on: value })
               const name = copy.methods[method].label
               if (!result.ok) {
                    setOn((prev) => ({ ...prev, [method]: !value }))
                    toast.error(m.errors[result.error])
               } else
                    toast.success(
                         interpolate(value ? copy.methodOn : copy.methodOff, { method: name }),
                    )
               router.refresh()
          })
     }

     return (
          <SettingsSection title={copy.methodsTitle} note={copy.methodsNote}>
               {!active && (
                    <p
                         data-testid="gateway-methods-inactive"
                         className="rounded-xl bg-saffron-50 p-3 text-sm text-ink"
                    >
                         {copy.methodsInactive}
                    </p>
               )}
               <ul className="divide-y divide-line" data-testid="gateway-methods">
                    {ROWS.map(({ method, logo }) => {
                         const row = copy.methods[method]
                         const needs = method === 'autoRenew' && noSaving
                         return (
                              <li
                                   key={method}
                                   className="flex items-center justify-between gap-4 py-3 first:pt-0"
                              >
                                   <div className="flex min-w-0 items-center gap-3">
                                        <PaymentMethodTile logo={logo} icon={RefreshCw} />
                                        <div className="min-w-0">
                                             <p className="text-sm font-medium text-ink">
                                                  {row.label}
                                             </p>
                                             <p className="text-xs text-ink-3">
                                                  {needs ? copy.autoRenewNeeds : row.hint}
                                             </p>
                                        </div>
                                   </div>
                                   <Toggle
                                        name={`method-${method}`}
                                        checked={on[method] && !needs}
                                        onChange={(value) => flip(method, value)}
                                        label={row.label}
                                        disabled={saving || needs}
                                   />
                              </li>
                         )
                    })}
                    <li className="flex items-center justify-between gap-4 py-3 last:pb-0">
                         <div className="flex min-w-0 items-center gap-3">
                              <PaymentMethodTile icon={Landmark} />
                              <div className="min-w-0">
                                   <p className="text-sm font-medium text-ink">
                                        {copy.methods.transfer.label}
                                   </p>
                                   <p className="text-xs text-ink-3">
                                        {copy.methods.transfer.hint}
                                   </p>
                              </div>
                         </div>
                         <span className="shrink-0 rounded-full bg-success/10 px-2.5 py-1 text-xs font-semibold text-success">
                              {copy.always}
                         </span>
                    </li>
               </ul>
          </SettingsSection>
     )
}
