/**
 * URLs of the signed-in app (route group `src/app/(frontend)/(app)`) — the one place they are
 * written. Used by the sidebar menu, onboarding redirects and server actions.
 */
export const APP_ROUTES = {
     /** Dashboard → Overview: today, live (KPIs, best sellers, tables) */
     dashboard: '/dashboard',
     /** Dashboard → Analytics: charts and trends (`?range=today|7d|30d|90d|custom&from=&to=`) */
     dashboardAnalytics: '/dashboard/analytics',
     /** Menu: categories + dishes (Module 8) */
     menu: '/menu',
     /** Guest menu design: choose one of the templates */
     menuDesign: '/menu/design',
     /** Import from Excel: the template file (.xlsx) */
     menuImportTemplate: '/menu/import-template',
     /** Export to Excel: every dish (.xlsx, the template's columns) */
     menuExport: '/menu/export',
     /** Every menu (Lunch, Dinner…) with its schedule (sidebar → Menus) */
     menuMenus: '/menu/menus',
     /** Every category (sidebar → Categories) */
     menuCategories: '/menu/categories',
     /** Every product, with filters (sidebar → Products) */
     menuProducts: '/menu/products',
     /** Full-page preview with the restaurant's own menu (opens in a new tab). The template is a
      *  query parameter, not part of the path; without it the current design is shown. */
     menuPreview: (template?: string) =>
          template
               ? `/menu/design/preview?template=${encodeURIComponent(template)}`
               : '/menu/design/preview',
     /** Orders (Module 1): floor plan, order tasks, order detail */
     orders: '/orders',
     /** Kitchen display (Module 6): the dark 3-column ticket board, full screen (no sidebar) */
     kitchen: '/kitchen',
     /** Kitchen tickets on 80 mm paper (`?ids=1,2`; `&print=1` prints them at once) */
     kitchenTickets: '/kitchen/tickets',
     /** Customer display (ABA's POS flow): a second monitor at the counter — the ABA QR the cashier
      *  shows, big, then "Thank you"; full screen (no sidebar) */
     customerDisplay: '/display',
     /** Cashier POS (Module 7, guide p.14): tables · bill · take payment; staff orders
      *  (`?visit=` a visit, `?table=` a free table, none = a new sale with no table; `&pay=1` opens Take payment) */
     pos: '/pos',
     /** The POS with no internet: new sales paid in cash, saved on the device (billing offline/).
      *  Opened by the service worker when /pos can't load; full page, no sign-in needed */
     posOffline: '/pos-offline',
     /** Billing (Module 3): today's paid invoices (refunds) */
     billing: '/billing',
     cashDrawer: '/billing/drawer',
     /** Counter → Transactions: today's orders at this branch, filtered (`?tab=&q=&staff=&page=`) */
     counterTransactions: '/billing/transactions',
     /** One paid invoice's 80 mm receipt, full page (`?print=1` prints it at once) */
     receipt: (number: string) => `/receipt/${encodeURIComponent(number)}`,
     /** A short 80 mm test receipt, to check the printer (`?print=1` prints it at once) */
     receiptTest: '/receipt/test',
     tables: '/tables',
     /** Sales Reports (Module 11) → Summary: the closing report per business day and shift
      *  (`?from=&to=&scope=all`; the other report tabs take the same query) */
     reports: '/reports',
     /** Sales Reports → Transactions: every order, filtered (`&tab=&q=&txShift=&staff=&page=`) */
     reportsTransactions: '/reports/transactions',
     /** Sales Reports → By staff */
     reportsStaff: '/reports/staff',
     /** Sales Reports → By item */
     reportsItems: '/reports/items',
     /** Sales Reports → Journal (accounting) */
     reportsJournal: '/reports/journal',
     /** Sales Reports → Cash drawers: every drawer of the days, dollars and Riel (read only) */
     reportsDrawers: '/reports/drawers',
     /** The Sales summary as an .xlsx file (same query as the page, plus `sheet=`) */
     reportsExport: '/reports/export',
     /** Tables page, "QR codes" tab: how many tables + their QR codes */
     tablesQr: '/tables?view=qr',
     /** Settings (Module 13) — opens on Restaurant profile */
     settings: '/settings',
     /** The organization's logo, cover, description and social links */
     settingsProfile: '/settings/profile',
     /** Guest menu defaults: design, first language, Riel prices */
     settingsMenu: '/settings/menu',
     /** Work shifts (restaurant + this branch) and journal account codes — the Sales summary */
     settingsShifts: '/settings/shifts',
     /** This branch's Kitchen display on / off (off = counter service: POS orders served at once) */
     settingsService: '/settings/service',
     settingsPrinter: '/settings/printer',
     settingsOffline: '/settings/offline',
     /** Telegram alerts: the restaurant's group (chat ID, topic), which alerts, Send a test */
     settingsNotifications: '/settings/notifications',
     /** Online payment (Module 4): the restaurant's ABA PayWay keys, Test connection, on / off */
     settingsPayments: '/settings/payments',
     /** Taxes & charges, exchange rate (decided 2026-12-11) */
     settingsRates: '/settings/rates',
     /** Payments (sidebar, Module 4): what guests can choose on their bill — KHQR, ABA Pay, card, cash */
     payments: '/payments',
     /** Staff (Module 12): the team, Add staff, roles & permissions, staff mode for a device */
     staff: '/staff',
     /** A device in staff mode: the PIN pad (no sidebar) */
     staffSignIn: '/staff-sign-in',
     /** The signed-in staff member: clock in / breaks, my sales, Close my shift */
     myShift: '/my-shift',
     /** Inventories (inventory module) */
     inventory: '/inventory',
     /** Stock on hand, adjust stock (inventory module) */
     inventoryStock: '/inventory/stock',
     /** Goods received (inventory module) */
     inventoryReceipts: '/inventory/receipts',
     /** Stock moved between locations and branches (inventory module) */
     inventoryTransfers: '/inventory/transfers',
     /** Counts of a location: stock set to what was counted (inventory module) */
     inventoryStocktakes: '/inventory/stocktakes',
     /** The stock ledger (inventory module) */
     inventoryMovements: '/inventory/movements',
     /** Recipes: what each dish uses from stock (inventory module) */
     inventoryRecipes: '/inventory/recipes',
     /** Portions left per dish, from its recipe and the stock (inventory module) */
     inventoryProducts: '/inventory/products',
     /** Stock items (inventory module) */
     stockItems: '/inventory/items',
     /** Stock groups: the restaurant's own groups of stock items (inventory module) */
     stockGroups: '/inventory/groups',
     /** Stock locations (inventory module) */
     stockLocations: '/inventory/locations',
     /** Plan & billing (subscriptions module, guide p.26): the restaurant's tok-scan plan */
     settingsBilling: '/settings/billing',
     /** A paid plan invoice's receipt, A4, to print or save as PDF (subscriptions module) */
     planReceipt: (number: string) => `/plan-receipt/${encodeURIComponent(number)}`,
} as const

/** tok-scan super-admin console (guide p.27) — route `src/app/(frontend)/console`. */
export const CONSOLE_ROUTES = {
     home: '/console',
     /** Staff login (owners use /login) — shows tok-scan's login in staff mode, see next.config */
     login: '/admin/login',
     organizations: '/console/organizations',
     approvals: '/console/approvals',
     /** tok-scan's own ABA account (restaurants pay their plan into it) */
     gateways: '/console/gateways',
     /** Edit one organization (support) */
     editOrganization: (id: number | string) => `/console/organizations/${id}/edit`,
     /** Payload's raw data admin (edit any record) */
     dataAdmin: '/admin',
} as const
