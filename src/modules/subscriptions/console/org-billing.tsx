import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { PLAN_NAMES } from '@/modules/core'
import { getCurrentUser } from '@/modules/tenancy'
import type { PlanInvoice } from '@/payload-types'
import { formatDate, formatMoney, interpolate } from '@/shared/i18n/format'

import { InvoiceActions } from './invoice-actions'
import { loadOrgBilling } from './data'

/**
 * The Plan & billing block of the console's organization panel (tok-scan staff): what the
 * restaurant is on, the invoice waiting for payment with Mark paid / Cancel invoice, and the last
 * one paid. Server component — the caller has already checked it is tok-scan staff.
 */
export async function OrgBilling({ organizationId }: { organizationId: number }) {
     const { m, locale } = await getTranslations('subscriptions')
     const landing = (await getTranslations('landing', locale)).m.pricing
     const { payload } = await getCurrentUser()
     const data = await loadOrgBilling(payload, organizationId)
     if (!data) return null

     const copy = m.console
     const date = (value: string | Date) => formatDate(value, locale)
     const money = (n: number) => formatMoney(n, 'USD', { cents: !Number.isInteger(n) })
     const periodName = (period: PlanInvoice['period'] | null) =>
          period === 'year' ? landing.yearly : landing.monthly
     const { current, open, lastPaid } = data

     const standing =
          current.plan === 'trial'
               ? m.current.trial
               : current.paidUntil
                 ? interpolate(copy.paidUntil, {
                        plan: PLAN_NAMES[current.plan],
                        period: periodName(current.period),
                        date: date(current.paidUntil),
                   })
                 : interpolate(copy.manual, { plan: PLAN_NAMES[current.plan] })

     return (
          <section
               aria-labelledby="org-billing-title"
               data-testid="org-billing"
               className="space-y-2 border-b border-line p-4 text-sm"
          >
               <h2 id="org-billing-title" className="font-semibold text-ink">
                    {copy.title}
               </h2>
               <p className="text-ink-2">{standing}</p>

               {open ? (
                    <div className="space-y-3 rounded-xl border border-saffron-300 bg-saffron-50/60 p-3">
                         <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                   <p className="font-semibold text-ink">{copy.waiting}</p>
                                   <p className="text-xs text-ink-2">
                                        {[
                                             PLAN_NAMES[open.plan],
                                             periodName(open.period),
                                             m.kinds[open.kind],
                                             open.number,
                                        ].join(' · ')}
                                   </p>
                                   <p className="text-xs text-ink-3">
                                        {interpolate(m.open.covers, {
                                             start: date(open.periodStart),
                                             end: date(open.periodEnd),
                                        })}
                                   </p>
                              </div>
                              <p className="tabular shrink-0 text-lg font-bold text-ink">
                                   {money(open.amount)}
                              </p>
                         </div>
                         <TranslationsProvider namespaces={['subscriptions']}>
                              <InvoiceActions
                                   invoice={{
                                        id: open.id,
                                        number: open.number,
                                        amount: money(open.amount),
                                   }}
                              />
                         </TranslationsProvider>
                    </div>
               ) : (
                    <p className="text-xs text-ink-3">{copy.noInvoice}</p>
               )}

               {lastPaid && (
                    <p className="text-xs text-ink-3">
                         {interpolate(copy.lastPaid, {
                              number: lastPaid.number,
                              amount: money(lastPaid.amount),
                              date: date(lastPaid.paidAt ?? lastPaid.updatedAt),
                              via: m.history.via[lastPaid.paidVia ?? 'manual'],
                         })}
                         {lastPaid.reference ? ` · ${lastPaid.reference}` : ''}
                    </p>
               )}
          </section>
     )
}
