/**
 * The restaurant profile as pages use it (guest menu header + info card, the Profile tab):
 * the organization's profile (Settings → Restaurant profile) + this branch's details (Wi-Fi,
 * phone, address, opening hours). Pure mapping from the database documents.
 */
import type { Organization, Outlet } from '@/payload-types'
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

/** Restaurants are in Cambodia (Module 14: timezone Asia/Phnom_Penh) */
const RESTAURANT_TIME_ZONE = 'Asia/Phnom_Penh'

/** Today's weekday where the restaurant is (not where the server runs) — for "Open today" */
export function todayAtRestaurant(now = new Date()): Weekday | null {
     const day = new Intl.DateTimeFormat('en-US', {
          weekday: 'short',
          timeZone: RESTAURANT_TIME_ZONE,
     })
          .format(now)
          .toLowerCase()
     return WEEKDAYS.find((d) => d === day) ?? null
}
