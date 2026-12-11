/**
 * Sidebar menu (design guide p.8 / p.24) — groups and items, in order. An item with an `href` is
 * built; without one it shows "Soon" until its module exists.
 */
import {
     BookOpen,
     Boxes,
     ChefHat,
     CalendarClock,
     ChartColumn,
     ClipboardList,
     Clock3,
     LayoutDashboard,
     Package,
     Palette,
     QrCode,
     Settings,
     Tag,
     UserRound,
     Users,
     UtensilsCrossed,
     Wallet,
     type LucideIcon,
} from 'lucide-react'

import type { Permission, Permissions } from '@/modules/core'
import { APP_ROUTES } from '@/shared/config/app-routes'

export const NAV_GROUPS = ['overview', 'catalogue', 'operations', 'people'] as const
export type NavGroupId = (typeof NAV_GROUPS)[number]

export const NAV_ITEMS = [
     'dashboard',
     'myShift',
     'menu',
     'menus',
     'categories',
     'products',
     'design',
     'orders',
     'kitchen',
     'inventory',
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
     /** Other addresses that belong to it (its tabs), e.g. Orders → /pos, /billing */
     also?: readonly string[]
     /** Unlocks later (QR codes: after the menu exists) */
     lockable?: boolean
     /**
      * Who sees it (Module 12): a permission of the guide's matrix, 'owner' (the owner's own
      * browser, never a staff device) or 'staff' (a staff device only). None = everyone.
      */
     need?: Permission | 'owner' | 'staff'
}

export const NAV: { group: NavGroupId; items: NavItem[] }[] = [
     {
          group: 'overview',
          items: [
               {
                    id: 'dashboard',
                    icon: LayoutDashboard,
                    href: APP_ROUTES.dashboard,
                    need: 'viewDashboard',
               },
               // The signed-in staff member's clock, breaks and own sales
               { id: 'myShift', icon: Clock3, href: APP_ROUTES.myShift, need: 'staff' },
          ],
     },
     {
          group: 'catalogue',
          items: [
               // Menu Management = categories + products together (guide p.9); each also has its own page
               { id: 'menu', icon: BookOpen, href: APP_ROUTES.menu, need: 'editMenu' },
               { id: 'menus', icon: CalendarClock, href: APP_ROUTES.menuMenus, need: 'editMenu' },
               { id: 'categories', icon: Tag, href: APP_ROUTES.menuCategories, need: 'editMenu' },
               { id: 'products', icon: Package, href: APP_ROUTES.menuProducts, need: 'editMenu' },
               // Guest menu templates (6; one free, all from Growth)
               { id: 'design', icon: Palette, href: APP_ROUTES.menuDesign, need: 'editMenu' },
          ],
     },
     {
          group: 'operations',
          items: [
               // Orders (Module 1) — for cashiers also the counter: its tabs POS (/pos, Module 7),
               // Paid today (/billing) and Cash drawer
               {
                    id: 'orders',
                    icon: ClipboardList,
                    href: APP_ROUTES.orders,
                    also: [APP_ROUTES.pos, APP_ROUTES.billing],
                    need: 'workOrders',
               },
               // Full screen, no sidebar: the dark ticket board for a kitchen tablet (Module 6)
               { id: 'kitchen', icon: ChefHat, href: APP_ROUTES.kitchen, need: 'useKitchen' },
               // Inventory (Module 17): stock items, locations — tabs under /inventory; owner for now
               { id: 'inventory', icon: Boxes, href: APP_ROUTES.inventory, need: 'owner' },
               // Online payment (Module 4): ABA PayWay, and what guests can choose on their bill
               { id: 'payments', icon: Wallet, href: APP_ROUTES.payments, need: 'owner' },
               { id: 'tables', icon: UtensilsCrossed, href: APP_ROUTES.tables, need: 'owner' },
               {
                    id: 'qr',
                    icon: QrCode,
                    href: '/onboarding/tables/print',
                    lockable: true,
                    need: 'owner',
               },
          ],
     },
     {
          group: 'people',
          items: [
               { id: 'customers', icon: Users, need: 'owner' },
               { id: 'staff', icon: UserRound, href: APP_ROUTES.staff, need: 'manageStaff' },
               { id: 'reports', icon: ChartColumn, href: APP_ROUTES.reports, need: 'viewReports' },
               { id: 'settings', icon: Settings, href: APP_ROUTES.settings, need: 'owner' },
          ],
     },
]

/** May this person see the item? (the owner's browser, or the staff member on a staff device) */
export function canSee(item: NavItem, access: { can: Permissions; staffMode: boolean }): boolean {
     // Staff devices list only what they can open: no "Soon" items (the owner still sees them)
     if (!item.href && access.staffMode) return false
     if (!item.need) return true
     if (item.need === 'owner') return !access.staffMode
     if (item.need === 'staff') return access.staffMode
     return access.can[item.need]
}

/** The menu item (and its group) for a URL — gives every app page its title. */
export function navItemFor(pathname: string): { group: NavGroupId; item: NavItem } {
     // The most specific link wins: /menu/design → "Menu design", not "Menu Management"
     let best: { group: NavGroupId; item: NavItem; length: number } | undefined
     for (const { group, items } of NAV) {
          for (const item of items) {
               for (const href of item.href ? [item.href, ...(item.also ?? [])] : []) {
                    if (!(pathname === href || pathname.startsWith(`${href}/`))) continue
                    if (!best || href.length > best.length)
                         best = { group, item, length: href.length }
               }
          }
     }
     return best
          ? { group: best.group, item: best.item }
          : { group: 'overview', item: NAV[0]!.items[0]! }
}
