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
          upgrade: 'Upgrade for more outlets',
          bookedFull: '{plan} is booked next · cancel the change for more outlets',
          switched: 'Now working in {outlet}',
          create: {
               title: 'Create outlet',
               name: 'Outlet name',
               address: 'Address',
               phone: 'Phone',
               copyFrom: 'Copy from {outlet}',
               copyHint:
                    'Only what you tick is added to the new outlet. You can tick more later on each item (Available in).',
               tickAll: 'Tick all',
               tickNone: 'Untick all',
               settings: 'Settings',
               settingsHint:
                    'Currency, taxes, opening hours, shifts and service options. Unticked: tok-scan’s defaults.',
               categories: 'Menu categories',
               categoriesCount: '{ticked} of {total} ticked',
               chooseCategories: 'Choose',
               dishes: 'Their dishes',
               dishesHint: 'The {count} dishes {outlet} sells in the ticked categories.',
               prices: '{outlet}’s own prices',
               pricesHint: 'The prices changed for this outlet. Unticked: the menu prices.',
               stockItems: 'Stock items',
               stockItemsHint: '{count} items to keep and count. Stock starts at 0.',
               stockLocations: 'Stock locations',
               stockLocationsHint: '{count} places (store room, kitchen…), empty.',
               tables: 'Tables & floor plan',
               tablesHint: '{count} tables with NEW QR codes to print.',
               staffNote:
                    'Staff are not copied: add them in Staff, each with a PIN for the new outlet.',
               submit: 'Create outlet',
               cancel: 'Cancel',
               created: '{outlet} is ready and you are working in it.',
          },
          errors: {
               tableLimit:
                    'Copying these tables goes over your plan’s table limit. Untick Tables or upgrade.',
               denied: 'Only the owner can do this.',
               notFound: 'This outlet is no longer available.',
               limit: 'All outlets of your plan are in use. Upgrade to add more.',
               invalid: 'Check the outlet name.',
               failed: 'Something went wrong. Please try again.',
          },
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
     /** Plan ran out: paid plan → grace days (a bar on every page), then locked · trial → locked at once */
     planLock: {
          grace: 'Your {plan} plan ended on {date}. Pay by {locks}, or tok-scan locks your restaurant.',
          graceStaff:
               'This restaurant’s plan has ended. tok-scan locks it on {locks} unless the owner pays.',
          lockedTitle: 'Your restaurant is locked',
          locked: 'Your {plan} plan ended on {date} and the {days}-day grace period is over. Pay your plan to unlock tok-scan at once — your menu, orders and data are all kept.',
          lockedTrial:
               'Your free trial ended on {date}. Choose a plan to unlock tok-scan at once — your menu, orders and data are all kept.',
          lockedStaff:
               'This restaurant’s tok-scan plan has ended. Ask the owner to pay it in Plan & billing; everything opens again at once.',
          guests: 'Guests can’t order by QR until it’s paid.',
          pay: 'Pay now',
          choose: 'Choose a plan',
          help: 'Need help? Contact tok-scan',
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
