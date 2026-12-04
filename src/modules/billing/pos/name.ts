import type { BillingContent } from '@/i18n/en/billing'
import { interpolate } from '@/shared/i18n/format'

/** "Table T01"; with no table "Takeaway #0007", or "Dining #0007" when the guest eats here */
export function visitName(
     visit: { label: string; takeaway: boolean; eatIn?: boolean; short: string },
     copy: { pos: BillingContent['pos']; desk: BillingContent['desk'] },
): string {
     if (!visit.takeaway) return interpolate(copy.desk.table, { label: visit.label })
     return interpolate(visit.eatIn ? copy.pos.diningName : copy.pos.takeawayName, {
          number: visit.short,
     })
}
