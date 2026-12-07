/** English — the source of truth for checkout payments (payment-methods module): km and zh must match it. */
import type { CheckoutPaymentErrorCode, CheckoutPaymentStatus } from '@/modules/payment-methods'

export const paymentMethodsCheckoutPayments = {
     meta: { title: 'Checkout payments' },
     intro: 'Every checkout payment of your restaurant, in one place.',
     list: {
          add: 'Add checkout payment',
          empty: 'No checkout payments yet.',
          delete: 'Delete',
          /** `{name}` */
          deleteTitle: 'Delete “{name}”?',
          deleteBody: 'This can’t be undone.',
          status: { active: 'Active', archived: 'Archived' } satisfies Record<
               CheckoutPaymentStatus,
               string
          >,
     },
     form: {
          addTitle: 'Add checkout payment',
          name: 'Name',
          save: 'Save',
          saving: 'Saving…',
     },
     errors: {
          required: 'Please fill this in.',
          tooLong: 'This is too long.',
          generic: 'Something went wrong. Please try again.',
     } satisfies Record<CheckoutPaymentErrorCode, string>,
}

export type PaymentMethodsCheckoutPaymentsContent = typeof paymentMethodsCheckoutPayments
