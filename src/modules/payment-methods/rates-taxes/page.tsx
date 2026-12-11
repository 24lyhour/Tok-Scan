import { ArrowRightLeft, Percent } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { SettingsHeader } from '@/modules/settings'
import { SettingsSection } from '@/modules/settings/rules'
import { getOrgContext } from '@/modules/tenancy'
import { OUTLET_DEFAULTS } from '@/modules/tenancy/rules'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { interpolate } from '@/shared/i18n/format'
import { cn } from '@/shared/lib/utils'

import { loadExchangeRates } from '../exchange-rate/data'
import { ExchangeRateForm } from '../exchange-rate/form'
import { ExchangeRatesList } from '../exchange-rate/rates-list'
import { rateSettingsOf } from '../logic/exchange-rate'
import { exchangeRateNow } from '../server/rates'
import { type BranchTaxes, TaxesEditor } from '../taxes/editor'

export async function ratesTaxesMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('paymentMethods')
     return { title: m.ratesTaxes.title }
}

/**
 * /settings/rates — this branch's money settings (decided 2026-12-11, its own tab next to
 * Payments), in two short views (`?view=`): the Exchange rate (default: in use now, Manual /
 * Automatic, its list) and Taxes & charges (VAT, service charge: on / off, %). The switch on top
 * carries count badges (rates, scheduled, taxes on). Owner / admin edit; others don't see the page.
 */
const VIEWS = ['rate', 'taxes'] as const
type View = (typeof VIEWS)[number]

export async function RatesTaxesPage({
     searchParams,
}: {
     searchParams?: Promise<Record<string, string | string[] | undefined>>
}) {
     const view: View = (await searchParams)?.view === 'taxes' ? 'taxes' : 'rate'
     const { payload, user, outlet, canSetUp, staffMode } = await getOrgContext()
     if (staffMode || !canSetUp) redirect(APP_ROUTES.settingsProfile)
     const { m } = await getTranslations('paymentMethods')
     const rates = await loadExchangeRates(payload, outlet, user)
     // The rate in use right now (a rate scheduled for today started at 00:00)
     const rateSettings = {
          ...rateSettingsOf(outlet.currency),
          rate: await exchangeRateNow(payload, outlet),
     }
     const scheduled = rates.filter((r) => r.status === 'scheduled').length
     const t = outlet.taxes
     const taxes: BranchTaxes = {
          vat: {
               enabled: t?.vatEnabled ?? OUTLET_DEFAULTS.vatEnabled,
               percent: t?.vatPercent ?? OUTLET_DEFAULTS.vatPercent,
          },
          service: {
               enabled: t?.serviceChargeEnabled ?? OUTLET_DEFAULTS.serviceChargeEnabled,
               percent: t?.serviceChargePercent ?? OUTLET_DEFAULTS.serviceChargePercent,
          },
     }

     const taxesOn = [taxes.vat, taxes.service].filter((x) => x.enabled).length

     return (
          <TranslationsProvider namespaces={['paymentMethods']}>
               <div className="mx-auto max-w-3xl space-y-5">
                    <SettingsHeader
                         active="rates"
                         title={m.ratesTaxes.title}
                         subtitle={interpolate(m.ratesTaxes.intro, { branch: outlet.name })}
                    />
                    {/* Two short views instead of one long page; the badges say what's inside */}
                    <nav
                         aria-label={m.ratesTaxes.title}
                         className="grid grid-cols-2 gap-1 rounded-xl border border-line bg-white p-1"
                    >
                         {VIEWS.map((id) => {
                              const current = id === view
                              const badges =
                                   id === 'rate'
                                        ? [
                                               {
                                                    text: interpolate(m.ratesTaxes.badges.rates, {
                                                         count: rates.length,
                                                    }),
                                                    tone: 'brand',
                                               },
                                               ...(scheduled > 0
                                                    ? [
                                                           {
                                                                text: interpolate(
                                                                     m.ratesTaxes.badges.scheduled,
                                                                     { count: scheduled },
                                                                ),
                                                                tone: 'saffron',
                                                           },
                                                      ]
                                                    : []),
                                          ]
                                        : [
                                               {
                                                    text: interpolate(m.ratesTaxes.badges.on, {
                                                         count: taxesOn,
                                                    }),
                                                    tone: 'brand',
                                               },
                                          ]
                              return (
                                   <Link
                                        key={id}
                                        href={
                                             id === 'rate'
                                                  ? APP_ROUTES.settingsRates
                                                  : `${APP_ROUTES.settingsRates}?view=taxes`
                                        }
                                        aria-current={current ? 'page' : undefined}
                                        className={cn(
                                             'flex min-h-11 flex-wrap items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold outline-none focus-visible:ring-3 focus-visible:ring-brand-300',
                                             current
                                                  ? 'bg-brand-700 text-white'
                                                  : 'text-ink-2 hover:bg-paper hover:text-ink',
                                        )}
                                   >
                                        {id === 'rate' ? (
                                             <ArrowRightLeft aria-hidden className="size-4" />
                                        ) : (
                                             <Percent aria-hidden className="size-4" />
                                        )}
                                        {m.ratesTaxes.views[id]}
                                        {badges.map((b) => (
                                             <span
                                                  key={b.text}
                                                  className={cn(
                                                       'tabular inline-flex h-5 items-center rounded-full px-2 text-xs font-bold',
                                                       current
                                                            ? 'bg-white/20 text-white'
                                                            : b.tone === 'saffron'
                                                              ? 'bg-saffron-50 text-saffron-600'
                                                              : 'bg-brand-50 text-brand-700',
                                                  )}
                                             >
                                                  {b.text}
                                             </span>
                                        ))}
                                   </Link>
                              )
                         })}
                    </nav>
                    {view === 'rate' ? (
                         <SettingsSection
                              title={m.rate.title}
                              note={interpolate(m.rate.note, { branch: outlet.name })}
                         >
                              <div className="space-y-6">
                                   <ExchangeRateForm
                                        outletId={outlet.id}
                                        settings={rateSettings}
                                        canEdit={canSetUp}
                                   />
                                   <ExchangeRatesList
                                        rows={rates}
                                        canEdit={canSetUp}
                                        automatic={rateSettings.mode === 'auto'}
                                   />
                              </div>
                         </SettingsSection>
                    ) : (
                         <SettingsSection
                              title={m.taxes.title}
                              note={interpolate(m.taxes.note, { branch: outlet.name })}
                         >
                              <TaxesEditor taxes={taxes} canEdit={canSetUp} />
                         </SettingsSection>
                    )}
               </div>
          </TranslationsProvider>
     )
}
