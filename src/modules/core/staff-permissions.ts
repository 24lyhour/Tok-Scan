/**
 * Staff roles and what each may do (guide p.17, Module 12 spec §2) — the ONE place the matrix
 * lives. Pages and actions ask `permissionsOf(role).<permission>`; plain data, safe everywhere.
 *
 * The owner (org `owner` / `admin`, signed in with email) is Admin. Staff (PIN sign-in on a device
 * in staff mode) have one of STAFF_ROLES.
 */
export const STAFF_ROLES = ['manager', 'cashier', 'kitchen', 'waiter'] as const
export type StaffRole = (typeof STAFF_ROLES)[number]

/** Who is working: the owner (admin) or a staff member's role; null = nobody (PIN pad) */
export type WorkRole = 'admin' | StaffRole

export const PERMISSIONS = [
     'viewDashboard',
     'editMenu',
     'workOrders',
     'useKitchen',
     'applyDiscount',
     'applyBigDiscount',
     'processPayments',
     'issueRefunds',
     'voidPaidOrders',
     'viewReports',
     'viewStock',
     'receiveStock',
     'moveStock',
     'manageStaff',
] as const
export type Permission = (typeof PERMISSIONS)[number]

/** Guide p.17, row by row */
export const PERMISSION_MATRIX: Record<Permission, readonly WorkRole[]> = {
     viewDashboard: ['admin', 'manager'],
     editMenu: ['admin', 'manager'],
     // + cashier: they see the tables and open Billing from them ("Take payment")
     workOrders: ['admin', 'manager', 'cashier', 'kitchen', 'waiter'],
     // The Kitchen screen: not the cashier, whose menu is Orders only (POS · Paid today · Cash drawer)
     useKitchen: ['admin', 'manager', 'kitchen', 'waiter'],
     applyDiscount: ['admin', 'manager', 'cashier'],
     applyBigDiscount: ['admin', 'manager'],
     processPayments: ['admin', 'manager', 'cashier'],
     issueRefunds: ['admin', 'manager'],
     voidPaidOrders: ['admin', 'manager'],
     viewReports: ['admin', 'manager'],
     // Inventory (Module 17 spec §5, decided 2026-12-11): the kitchen sees stock, receives
     // deliveries and records waste; transfers and stocktakes are for managers. Stock items,
     // locations stay the owner's (canSetUp); recipes follow editMenu.
     viewStock: ['admin', 'manager', 'kitchen'],
     receiveStock: ['admin', 'manager', 'kitchen'],
     moveStock: ['admin', 'manager'],
     manageStaff: ['admin'],
}

/**
 * 🛡 Sensitive: on a staff device, a PIN of someone whose role may (Billing asks it for big
 * discounts, voids and refunds — `billing/server/approve.ts`); the owner approves by themselves.
 */
export const SENSITIVE_PERMISSIONS: readonly Permission[] = [
     'editMenu',
     'applyBigDiscount',
     'issueRefunds',
     'voidPaidOrders',
     'manageStaff',
]

export type Permissions = Record<Permission, boolean>

/** Everything `role` may do; null (nobody signed in on the device) may do nothing */
export function permissionsOf(role: WorkRole | null): Permissions {
     return Object.fromEntries(
          PERMISSIONS.map((p) => [p, role !== null && PERMISSION_MATRIX[p].includes(role)]),
     ) as Permissions
}
