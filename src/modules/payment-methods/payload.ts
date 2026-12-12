/** Backend entry of the payment-methods module — imported by src/modules/index.ts, and the
 * organizations collection (its Payments (sidebar) switches). */
export { paymentMethodsCollections, paymentMethodsTenantScoped } from './collections'
export { guestPaymentsField, posPaymentsField } from './collections/guest-payments/field'
/** Gateway secrets at rest — tok-scan's own ABA key is encrypted the same way (subscriptions) */
export { decryptSecret, encryptSecret, isEncrypted } from './server/secret'
