import 'server-only'

import type { OrderPadData } from '@/modules/ordering/rules'
import { taxesFor, taxSettingsOf, usesPosTables } from '@/modules/ordering/rules'
import { posAllows, posPaymentsOf } from '@/modules/payment-methods/rules'
import type { OrgContext } from '@/modules/tenancy'
import type { Locale } from '@/shared/i18n/locales'

import {
     OFFLINE_SNAPSHOT_VERSION,
     type OfflineSnapshot,
     withoutPhotos,
} from '../logic/offline-sale'

/**
 * What the POS saves on this device for selling with no internet (decided 2026-12-16): the branch,
 * the dishes staff can sell, taxes, the Riel rate and the seller's drawer. None when this person
 * can't take orders on the POS (no order pad).
 */
export function offlineSnapshotOf(
     ctx: Pick<OrgContext, 'user' | 'organization' | 'outlet' | 'member'>,
     data: {
          pad: OrderPadData | null
          rate: number
          drawer: { rielHeld: number } | null
          locale: Locale
     },
): OfflineSnapshot | null {
     const { user, organization, outlet, member } = ctx
     if (!data.pad) return null
     const taxes = taxSettingsOf(outlet.taxes)
     return {
          v: OFFLINE_SNAPSHOT_VERSION,
          savedAt: new Date().toISOString(),
          locale: data.locale,
          organization: { id: organization.id, name: organization.name },
          outlet: {
               id: outlet.id,
               name: outlet.name,
               address: outlet.address ?? null,
               phone: outlet.phone ?? null,
               vatTin: outlet.vatTin ?? null,
          },
          cashier: member?.name ?? (user.name?.trim() || user.email),
          categories: withoutPhotos(data.pad.categories),
          kitchen: data.pad.kitchen,
          tablesOn: usesPosTables(outlet),
          taxes: { takeaway: taxesFor(taxes, 'takeaway'), dine_in: taxesFor(taxes, 'dine_in') },
          rate: data.rate,
          cashOn: posAllows(posPaymentsOf(organization), 'cash'),
          drawerOpen: data.drawer !== null,
          rielInDrawer: data.drawer?.rielHeld ?? 0,
     }
}
