import type { BillingContent } from '@/i18n/en/billing'
import { interpolate } from '@/shared/i18n/format'

/** "Table T01", or "Takeaway #0007" for an order with no table */
export function visitName(
     visit: { label: string; takeaway: boolean; short: string },
     copy: { pos: BillingContent['pos']; desk: BillingContent['desk'] },
): string {
     return visit.takeaway
          ? interpolate(copy.pos.takeawayName, { number: visit.short })
          : interpolate(copy.desk.table, { label: visit.label })
}
