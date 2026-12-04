import type { BillingContent } from '@/i18n/en/billing'
import { interpolate } from '@/shared/i18n/format'

/**
 * "Table T01"; with no table "Takeaway #0007" or "Dine-in #0007", then the guest's name or number
 * when one was given: "Dine-in #0007 · Dara"
 */
export function visitName(
     visit: { label: string; takeaway: boolean; eatIn?: boolean; short: string; guestTag?: string },
     copy: { pos: BillingContent['pos']; desk: BillingContent['desk'] },
): string {
     if (!visit.takeaway) return interpolate(copy.desk.table, { label: visit.label })
     const name = interpolate(visit.eatIn ? copy.pos.diningName : copy.pos.takeawayName, {
          number: visit.short,
     })
     return visit.guestTag ? `${name} · ${visit.guestTag}` : name
}
