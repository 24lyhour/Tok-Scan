/** English — the source of truth: every other language must have exactly the same keys. */
import type { PluralForms } from '@/shared/i18n/format'

import type { NavGroupId, NavItemId } from '@/modules/workspace'

export const workspace = {
     nav: {
          main: 'Main navigation',
          open: 'Open menu',
          locked: 'Add your menu first',
          groups: {
               overview: 'Overview',
               catalogue: 'Catalogue',
               operations: 'Operations',
               people: 'People & insights',
          } satisfies Record<NavGroupId, string>,
          items: {
               dashboard: 'Dashboard',
               myShift: 'My shift',
               menu: 'Menu Management',
               menus: 'Menus',
               categories: 'Categories',
               products: 'Products',
               design: 'Menu design',
               orders: 'Orders',
               kitchen: 'Kitchen display',
               inventory: 'Inventory',
               payments: 'Payments',
               tables: 'Tables',
               qr: 'QR Codes',
               customers: 'Customers',
               staff: 'Staff',
               reports: 'Sales Reports',
               settings: 'Settings',
          } satisfies Record<NavItemId, string>,
     },
     switcher: {
          label: 'Switch organization or outlet',
          current: '{outlet} · {index} of {total} outlets',
          organizations: 'Organizations',
          membership: '{role} · {outlets}',
          outletCount: { one: '{count} outlet', other: '{count} outlets' } as PluralForms,
          outletsOf: 'Outlets · {org}',
          tables: '{count} tables',
          allOutlets: 'All outlets',
          reportsOnly: 'reports only',
          createOutlet: 'Create outlet',
          used: '{used} / {max} used',
          roles: { owner: 'Owner', admin: 'Admin', member: 'Member' },
     },
     plan: {
          trial: 'Free trial',
          outlets: '{used}/{max} outlets',
          ends: 'Ends {date}',
          choose: 'Choose plan',
          paidUntil: 'Paid until {date}',
          manage: 'Plan & billing',
     },
     topbar: {
          today: 'Today, {date}',
          search: 'Search orders, tables, invoices…',
          notifications: 'Notifications',
     },
     /** A device in staff mode (Module 12): the signed-in staff member's card */
     staffMode: { device: 'Staff device', switch: 'Switch staff' },
     user: {
          role: '{role} · {org}',
     },
     dashboard: {
          tabs: { label: 'Dashboard', overview: 'Overview', analytics: 'Analytics' },
          kpi: {
               revenue: 'Sales (ordered)',
               orders: 'Total orders',
               pending: 'Pending orders',
               completed: 'Completed',
               customers: 'Customers',
               avgTicket: 'Avg. ticket',
          },
          noOrders: 'No orders yet — your numbers appear here once guests start ordering.',
          trend: {
               vsYesterday: '{change} vs this time yesterday',
               noCompare: 'Nothing to compare with yet',
               late: '{count} waiting over {minutes} min',
               onTime: 'All on time',
               nothingWaiting: 'Nothing waiting',
               served: "{rate}% of today's orders served",
          },
          salesNote:
               'Sales are what guests ordered today (cancelled orders left out), until billing is on. Updates every 30 s.',
          bestSellers: {
               title: 'Best sellers',
               period: 'Today',
               sold: '{count} sold',
               empty: 'No dishes sold yet today.',
          },
          liveTables: 'Live tables',
          inUse: '{used} of {total} in use',
          legend: {
               available: 'Available',
               occupied: 'Occupied',
               ordering: 'Ordering',
               awaiting: 'Awaiting payment',
          },
          editTables: 'Edit tables',
     },
}

export type WorkspaceContent = typeof workspace
