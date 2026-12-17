'use client'

import { useTranslations } from '@/i18n/client'
import { interpolate } from '@/shared/i18n/format'

import { SwitchCards, type SwitchRow } from '../components/switch-cards'
import type { ServiceSwitch } from '../validation/service.schema'

/** Settings → Kitchen & service: the branch's switches, each saved the moment it is flipped */
export function ServiceEditor({
     kitchenDisplay,
     posTables,
     guestPayFirst,
     branch,
     canEdit,
}: {
     kitchenDisplay: boolean
     /** Staff pick the guest's table on the POS (off: no tables, every sale paid first) */
     posTables: boolean
     /** Guests pay their QR order before the kitchen gets it (café, fast food) */
     guestPayFirst: boolean
     /** This branch's name: the settings are per branch */
     branch: string
     canEdit: boolean
}) {
     const copy = useTranslations('settings').m.service
     const rows: SwitchRow<ServiceSwitch>[] = [
          {
               field: 'kitchenDisplay',
               title: copy.kitchen,
               label: copy.kitchenLabel,
               on: copy.kitchenOn,
               off: copy.kitchenOff,
          },
          {
               // Decided 2026-12-04: guests may sit where they like, so tables are optional
               field: 'posTables',
               title: copy.tables,
               label: copy.tablesLabel,
               on: copy.tablesOn,
               off: copy.tablesOff,
          },
          {
               // Decided 2026-12-08: pay after eating (the guide's flow) or before the kitchen
               field: 'guestPayFirst',
               title: copy.guestPay,
               label: copy.guestPayLabel,
               on: copy.guestPayOn,
               off: copy.guestPayOff,
          },
     ]
     return (
          <SwitchCards
               rows={rows}
               values={{ kitchenDisplay, posTables, guestPayFirst }}
               note={interpolate(copy.kitchenNote, { branch })}
               canEdit={canEdit}
          />
     )
}
