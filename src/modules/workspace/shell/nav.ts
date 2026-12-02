/**
 * Sidebar menu (design guide p.8 / p.24) — groups and items, in order. An item with an `href` is
 * built; without one it shows "Soon" until its module exists.
 */
import {
     BookOpen,
     CalendarClock,
     ChartColumn,
     ClipboardList,
     LayoutDashboard,
     Package,
     Palette,
     QrCode,
     ReceiptText,
     Settings,
     Tag,
     UserRound,
     Users,
     UtensilsCrossed,
     Wallet,
     type LucideIcon,
} from 'lucide-react'

import { APP_ROUTES } from '@/shared/config/app-routes'

export const NAV_GROUPS = ['overview', 'catalogue', 'operations', 'people'] as const
export type NavGroupId = (typeof NAV_GROUPS)[number]

export const NAV_ITEMS = [
     'dashboard',
     'menu',
     'menus',
     'categories',
     'products',
     'design',
     'orders',
     'billing',
     'payments',
     'tables',
     'qr',
     'customers',
     'staff',
     'reports',
     'settings',
] as const
export type NavItemId = (typeof NAV_ITEMS)[number]

export type NavItem = {
     id: NavItemId
     icon: LucideIcon
     /** Built pages only */
     href?: string
     /** Unlocks later (QR codes: after the menu exists) */
     lockable?: boolean
}

export const NAV: { group: NavGroupId; items: NavItem[] }[] = [
     {
          group: 'overview',
          items: [{ id: 'dashboard', icon: LayoutDashboard, href: APP_ROUTES.dashboard }],
     },
     {
          group: 'catalogue',
          items: [
               // Menu Management = categories + products together (guide p.9); each also has its own page
               { id: 'menu', icon: BookOpen, href: APP_ROUTES.menu },
               { id: 'menus', icon: CalendarClock, href: APP_ROUTES.menuMenus },
               { id: 'categories', icon: Tag, href: APP_ROUTES.menuCategories },
               { id: 'products', icon: Package, href: APP_ROUTES.menuProducts },
               // Guest menu templates (6; one free, all from Growth)
               { id: 'design', icon: Palette, href: APP_ROUTES.menuDesign },
          ],
     },
     {
          group: 'operations',
          items: [
               { id: 'orders', icon: ClipboardList, href: APP_ROUTES.orders },
               { id: 'billing', icon: ReceiptText },
               { id: 'payments', icon: Wallet },
               { id: 'tables', icon: UtensilsCrossed, href: APP_ROUTES.tables },
               { id: 'qr', icon: QrCode, href: '/onboarding/tables/print', lockable: true },
          ],
     },
     {
          group: 'people',
          items: [
               { id: 'customers', icon: Users },
               { id: 'staff', icon: UserRound },
               { id: 'reports', icon: ChartColumn, href: APP_ROUTES.reports },
               { id: 'settings', icon: Settings, href: APP_ROUTES.settings },
          ],
     },
]

/** The menu item (and its group) for a URL — gives every app page its title. */
export function navItemFor(pathname: string): { group: NavGroupId; item: NavItem } {
     // The most specific link wins: /menu/design → "Menu design", not "Menu Management"
     let best: { group: NavGroupId; item: NavItem } | undefined
     for (const { group, items } of NAV) {
          for (const item of items) {
               const href = item.href
               if (!href || !(pathname === href || pathname.startsWith(`${href}/`))) continue
               if (!best || href.length > (best.item.href?.length ?? 0)) best = { group, item }
          }
     }
     return best ?? { group: 'overview', item: NAV[0]!.items[0]! }
}
