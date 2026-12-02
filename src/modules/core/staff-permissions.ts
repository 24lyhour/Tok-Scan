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
     'applyDiscount',
     'applyBigDiscount',
     'processPayments',
     'issueRefunds',
     'voidPaidOrders',
     'viewReports',
     'manageStaff',
] as const
export type Permission = (typeof PERMISSIONS)[number]

/** Guide p.17, row by row */
export const PERMISSION_MATRIX: Record<Permission, readonly WorkRole[]> = {
     viewDashboard: ['admin', 'manager'],
     editMenu: ['admin', 'manager'],
     // + cashier: they close tables when guests pay, until Billing (Module 3) exists
     workOrders: ['admin', 'manager', 'cashier', 'kitchen', 'waiter'],
     applyDiscount: ['admin', 'manager', 'cashier'],
     applyBigDiscount: ['admin', 'manager'],
     processPayments: ['admin', 'manager', 'cashier'],
     issueRefunds: ['admin', 'manager'],
     voidPaidOrders: ['admin', 'manager'],
     viewReports: ['admin', 'manager'],
     manageStaff: ['admin'],
}

/** 🛡 Sensitive: PIN re-entry once Billing / Payments exist (refused to other roles today) */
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
