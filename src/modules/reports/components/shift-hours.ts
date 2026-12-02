import { ALL_DAY, type Shift, timeOf } from '@/modules/tenancy/rules'
import { formatTime } from '@/shared/i18n/format'
import type { Locale } from '@/shared/i18n/locales'

import { shiftToken } from '../logic/export-sheets'

/**
 * " · 6:00 AM–2:00 PM" after a shift's name in a filter — only when every branch works that shift
 * at the same hours (else '' : never a wrong time).
 */
export function shiftHours(
     token: string,
     shiftsByBranch: readonly (readonly Shift[])[],
     locale: Locale,
): string {
     const spans = new Set(
          shiftsByBranch.flatMap((shifts) =>
               shifts
                    .filter((sh) => sh.key !== ALL_DAY.key && shiftToken(sh) === token)
                    .map((sh) => `${timeOf(sh.starts)}|${timeOf(sh.starts + sh.minutes)}`),
          ),
     )
     if (spans.size !== 1) return ''
     const [from = '', to = ''] = [...spans][0]!.split('|')
     return ` · ${formatTime(from, locale)}–${formatTime(to, locale)}`
}
