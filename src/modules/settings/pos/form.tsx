'use client'

import { Lightbulb } from 'lucide-react'

import { useTranslations } from '@/i18n/client'
import { interpolate } from '@/shared/i18n/format'

import { SwitchCards, type SwitchRow } from '../components/switch-cards'
import type { PosSwitch } from '../validation/service.schema'

/**
 * Settings → POS (decided 2026-12-17): print the receipt by itself after each payment, and send
 * offline sales by themselves once the internet is back (off: the cashier is asked). Each switch
 * is saved the moment it is flipped.
 */
export function PosSettingsEditor({
     autoPrintReceipt,
     offlineAutoSync,
     branch,
     canEdit,
}: {
     autoPrintReceipt: boolean
     offlineAutoSync: boolean
     /** This branch's name: the settings are per branch */
     branch: string
     canEdit: boolean
}) {
     const { m } = useTranslations('settings')
     const copy = m.pos
     const rows: SwitchRow<PosSwitch>[] = [
          {
               field: 'autoPrintReceipt',
               title: copy.printer,
               label: copy.printerLabel,
               on: copy.printerOn,
               off: copy.printerOff,
               tip: (
                    <p className="mt-4 flex items-start gap-2 rounded-xl bg-paper px-3 py-2.5 text-xs text-ink-2">
                         <Lightbulb
                              aria-hidden
                              className="mt-px size-4 shrink-0 text-saffron-500"
                         />
                         <span>{copy.printerTip}</span>
                    </p>
               ),
          },
          {
               field: 'offlineAutoSync',
               title: copy.offline,
               label: copy.offlineLabel,
               on: copy.offlineOn,
               off: copy.offlineOff,
          },
     ]
     return (
          <SwitchCards
               rows={rows}
               values={{ autoPrintReceipt, offlineAutoSync }}
               note={interpolate(m.service.kitchenNote, { branch })}
               canEdit={canEdit}
          />
     )
}
