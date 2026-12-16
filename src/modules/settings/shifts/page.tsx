import { redirect } from 'next/navigation'
import type { Metadata } from 'next'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { getOrgContext } from '@/modules/tenancy'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { accountCodesOf, drawerCurrenciesOf, type ShiftSetting } from '@/modules/tenancy/rules'

import { SettingsHeader } from '../components/settings-header'
import { defaultSlotTimes, SHIFT_SLOTS } from '../validation/shifts.schema'
import { ShiftsEditor, type SlotValues } from './form'

export async function shiftsSettingsMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('settings')
     return { title: m.meta.shifts }
}

/** Every slot for the form (up to 6): the saved shifts first, then empty ones (off, default times) */
const slotsOf = (saved: readonly ShiftSetting[] | null | undefined): SlotValues[] =>
     SHIFT_SLOTS.map((_, i) => {
          const s = saved?.[i]
          return {
               id: s?.id ?? '',
               name: s?.name ?? '',
               starts: s?.starts ?? defaultSlotTimes(i).starts,
               ends: s?.ends ?? defaultSlotTimes(i).ends,
               active: s ? s.active !== false : false,
          }
     })

/**
 * /settings/shifts — work shifts for the Sales summary report (the restaurant's, and this branch's
 * own or the restaurant's) and the journal's account codes.
 */
export async function ShiftsSettingsPage() {
     const { organization, outlet, canSetUp: canEdit, staffMode } = await getOrgContext()
     if (staffMode) redirect(APP_ROUTES.myShift)
     const { m } = await getTranslations('settings')

     return (
          <TranslationsProvider namespaces={['settings']}>
               <div className="mx-auto max-w-3xl space-y-5">
                    <SettingsHeader
                         active="shifts"
                         title={m.shifts.title}
                         subtitle={m.shifts.subtitle}
                    />
                    <ShiftsEditor
                         version={`${organization.updatedAt}|${outlet.updatedAt}`}
                         outletName={outlet.name}
                         values={{
                              org: slotsOf(organization.shifts),
                              own: slotsOf(outlet.shifts),
                              mode: outlet.shiftMode ?? 'restaurant',
                              accounts: accountCodesOf(organization.accounts),
                              drawer: drawerCurrenciesOf(outlet),
                         }}
                         canEdit={canEdit}
                    />
               </div>
          </TranslationsProvider>
     )
}
