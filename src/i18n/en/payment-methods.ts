/** English — the source of truth for payment methods (payment-methods module): km and zh must match it. */
import type { PaymentMethodsErrorCode, PaymentMethodStatus } from '@/modules/payment-methods'

export const paymentMethods = {
     meta: { title: 'Payment methods' },
     intro: 'Every payment method of your restaurant, in one place.',
     list: {
          add: 'Add payment method',
          empty: 'No payment methods yet.',
          delete: 'Delete',
          /** `{name}` */
          deleteTitle: 'Delete “{name}”?',
          deleteBody: 'This can’t be undone.',
          status: { active: 'Active', archived: 'Archived' } satisfies Record<
               PaymentMethodStatus,
               string
          >,
     },
     form: {
          addTitle: 'Add payment method',
          name: 'Name',
          save: 'Save',
          saving: 'Saving…',
     },
     errors: {
          required: 'Please fill this in.',
          tooLong: 'This is too long.',
          generic: 'Something went wrong. Please try again.',
     } satisfies Record<PaymentMethodsErrorCode, string>,
}

export type PaymentMethodsContent = typeof paymentMethods
