'use client'

import { Lightbulb } from 'lucide-react'

import { useTranslations } from '@/i18n/client'
import { DevicePrinterControls } from '@/modules/billing/client'
import { interpolate } from '@/shared/i18n/format'

import { SettingsSection } from '../components/settings-section'
import { SwitchCards } from '../components/switch-cards'

/** A tip under a switch: a lightbulb and one sentence */
export function SettingsTip({ children }: { children: string }) {
     return (
          <p className="mt-4 flex items-start gap-2 rounded-xl bg-paper px-3 py-2.5 text-xs text-ink-2">
               <Lightbulb aria-hidden className="mt-px size-4 shrink-0 text-saffron-500" />
               <span>{children}</span>
          </p>
     )
}

/**
 * Settings → Printer (decided 2026-12-17): first **this device** — print here or not (saved on the
 * device, anyone may set it) and a test page; then the branch's (owner / admin): **Auto print**,
 * the receipt by itself after each payment, and **Kitchen tickets**, one by itself for each new
 * order (POS, Kitchen display, Orders). Each is saved the moment it is flipped.
 */
export function PrinterSettingsEditor({
     autoPrintReceipt,
     autoPrintKitchen,
     branch,
     canEdit,
}: {
     autoPrintReceipt: boolean
     autoPrintKitchen: boolean
     /** This branch's name: Auto print is per branch */
     branch: string
     canEdit: boolean
}) {
     const { m } = useTranslations('settings')
     const copy = m.printer
     const device = useTranslations('billing').m.printer
     return (
          <div className="space-y-5">
               <SettingsSection title={device.title} note={device.note}>
                    <DevicePrinterControls />
               </SettingsSection>
               <SwitchCards
                    rows={[
                         {
                              field: 'autoPrintReceipt',
                              title: copy.auto,
                              label: copy.autoLabel,
                              on: copy.autoOn,
                              off: copy.autoOff,
                              tip: <SettingsTip>{copy.autoTip}</SettingsTip>,
                         },
                         {
                              field: 'autoPrintKitchen',
                              title: copy.kitchen,
                              label: copy.kitchenLabel,
                              on: copy.kitchenOn,
                              off: copy.kitchenOff,
                              tip: <SettingsTip>{copy.kitchenTip}</SettingsTip>,
                         },
                    ]}
                    values={{ autoPrintReceipt, autoPrintKitchen }}
                    note={interpolate(m.service.kitchenNote, { branch })}
                    canEdit={canEdit}
               />
          </div>
     )
}
