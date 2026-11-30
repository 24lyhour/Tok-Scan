/**
 * The restaurant profile as pages use it (guest menu header + info card, the Profile tab):
 * the organization's profile (Settings → Restaurant profile) + this branch's details (Wi-Fi,
 * phone, address, opening hours). Pure mapping from the database documents.
 */
import type { Organization, Outlet } from '@/payload-types'
import { clockAtRestaurant } from '@/shared/lib/time'
import {
     type OrganizationProfile,
     organizationProfileOf,
     type Weekday,
     WEEKDAYS,
} from '@/modules/tenancy/rules'

export type RestaurantProfile = OrganizationProfile & {
     outletName: string
     phone: string
     address: string
     hours: { days: Weekday[]; opens: string; closes: string }
     wifi: { name: string; password: string; showOnMenu: boolean }
}

export function profileOf(organization: Organization, outlet: Outlet): RestaurantProfile {
     return {
          ...organizationProfileOf(organization),
          outletName: outlet.name,
          phone: outlet.phone ?? '',
          address: outlet.address ?? '',
          hours: {
               days: outlet.openingHours?.days ?? [],
               opens: outlet.openingHours?.opens ?? '',
               closes: outlet.openingHours?.closes ?? '',
          },
          wifi: {
               name: outlet.wifi?.name ?? '',
               password: outlet.wifi?.password ?? '',
               showOnMenu: outlet.wifi?.showOnMenu ?? true,
          },
     }
}

/** Today's weekday where the restaurant is (not where the server runs) — for "Open today" */
export function todayAtRestaurant(now = new Date()): Weekday | null {
     const { weekday } = clockAtRestaurant(now)
     return WEEKDAYS.find((d) => d === weekday) ?? null
}
