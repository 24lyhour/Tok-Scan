'use client'

import { useTranslations } from '@/i18n/client'
import { interpolate } from '@/shared/i18n/format'

import { SwitchCards } from '../components/switch-cards'
import { SettingsTip } from '../printer/form'

/**
 * Settings → Offline (decided 2026-12-17): the branch's **Send when back online** — sales made with
 * no internet are sent by themselves once it is back, or (off) the cashier is asked and taps Send
 * now. Saved the moment it is flipped; a tip says how a device gets ready to sell offline.
 */
export function OfflineSettingsEditor({
     offlineAutoSync,
     branch,
     canEdit,
}: {
     offlineAutoSync: boolean
     /** This branch's name: the setting is per branch */
     branch: string
     canEdit: boolean
}) {
     const { m } = useTranslations('settings')
     const copy = m.offline
     return (
          <SwitchCards
               rows={[
                    {
                         field: 'offlineAutoSync',
                         title: copy.send,
                         label: copy.sendLabel,
                         on: copy.sendOn,
                         off: copy.sendOff,
                         tip: <SettingsTip>{copy.tip}</SettingsTip>,
                    },
               ]}
               values={{ offlineAutoSync }}
               note={interpolate(m.service.kitchenNote, { branch })}
               canEdit={canEdit}
          />
     )
}
