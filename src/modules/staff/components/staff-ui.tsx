import type { StaffContent } from '@/i18n/en/staff'
import { StatusPill, type StatusTone } from '@/shared/components/ui/status-pill'
import { formatTime, interpolate, localizeDigits } from '@/shared/i18n/format'
import type { Locale } from '@/shared/i18n/locales'
import { cn } from '@/shared/lib/utils'

import type { StaffPresence, StaffRole } from '../collections/staff-members/constants'
import { clockOf, hoursAndMinutes } from '../logic/clock'

/**
 * Small pieces every staff screen shares: role chip, presence pill, "06:00" and "7 h 45 min".
 * Plain components (no hooks): they render on the server and in client components alike.
 */
const ROLE_TONES: Record<StaffRole, string> = {
     manager: 'bg-info/10 text-info',
     cashier: 'bg-saffron-50 text-saffron-600',
     kitchen: 'bg-progress/10 text-progress',
     waiter: 'bg-kds-ready/10 text-kds-ready',
}

export function RoleChip({ role, m }: { role: StaffRole; m: StaffContent }) {
     return (
          <span
               className={cn(
                    'inline-flex rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap',
                    ROLE_TONES[role],
               )}
          >
               {m.roles[role]}
          </span>
     )
}

const PRESENCE_TONES: Record<StaffPresence, StatusTone> = {
     onShift: 'success',
     onBreak: 'warning',
     offShift: 'neutral',
     inactive: 'error',
}

export function PresencePill({ presence, m }: { presence: StaffPresence; m: StaffContent }) {
     return <StatusPill tone={PRESENCE_TONES[presence]}>{m.presence[presence]}</StatusPill>
}

/** A moment at the restaurant (UTC+7) in the reader's clock style: "6:00 AM" / "០៦:០០" */
export const clockLabel = (ms: number, locale: Locale) => formatTime(clockOf(ms), locale)

/** 465 → "7 h 45 min"; 20 → "20 min" */
export function durationLabel(minutes: number, m: StaffContent, locale: Locale) {
     const { h, m: min } = hoursAndMinutes(minutes)
     return localizeDigits(
          h > 0 ? interpolate(m.duration.hm, { h, m: min }) : interpolate(m.duration.m, { m: min }),
          locale,
     )
}
