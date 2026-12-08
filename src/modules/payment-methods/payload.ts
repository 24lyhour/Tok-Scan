/** Backend entry of the payment-methods module — imported by src/modules/index.ts, and the
 * organizations collection (its Payments (sidebar) switches). */
export { paymentMethodsCollections, paymentMethodsTenantScoped } from './collections'
export { guestPaymentsField, posPaymentsField } from './collections/guest-payments/field'
