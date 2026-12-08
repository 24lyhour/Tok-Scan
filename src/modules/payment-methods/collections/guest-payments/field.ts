import type { GroupField } from 'payload'

import { GUEST_PAY_METHODS } from '../payment-methods/constants'

/**
 * On the organization (Payments (sidebar), guide S08): which methods guests see on their bill.
 * All on by default; ABA KHQR also needs ABA PayWay switched on. `aba` is the old "ABA Pay" switch
 * (merged into ABA KHQR, 2026-12-08): unused and hidden, kept only so the database needs no change
 * for now — a later migration can drop it.
 */
export const guestPaymentsField: GroupField = {
     name: 'guestPayments',
     type: 'group',
     admin: { description: 'Payments (sidebar): what guests can choose on their bill' },
     fields: [
          ...GUEST_PAY_METHODS.map((name) => ({
               name,
               type: 'checkbox' as const,
               defaultValue: true,
          })),
          { name: 'aba', type: 'checkbox', defaultValue: true, admin: { hidden: true } },
     ],
}

/**
 * On the organization (Payments (sidebar), decided 2026-12-08): which methods the cashier can take
 * on the POS — ABA KHQR, card, cash (Other is always there). All on by default. Cash / card off
 * here is off for guests too (they pay those to a staff member).
 */
export const posPaymentsField: GroupField = {
     name: 'posPayments',
     type: 'group',
     admin: { description: 'Payments (sidebar): what the cashier can take on the POS' },
     fields: GUEST_PAY_METHODS.map((name) => ({
          name,
          type: 'checkbox' as const,
          defaultValue: true,
     })),
}
