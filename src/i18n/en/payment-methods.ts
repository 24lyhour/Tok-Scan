/** English — the source of truth for Settings → Online payment (payment-methods module): km and zh must match it. */
import type { PaymentMethodsErrorCode } from '@/modules/payment-methods'

export const paymentMethods = {
     meta: { title: 'Online payment' },
     title: 'Online payment',
     intro: 'Let guests pay their bill from their phone with ABA Mobile or any KHQR bank app. The money goes straight to your own ABA account.',
     aba: {
          title: 'ABA PayWay',
          note: 'The keys ABA gave you for your merchant account.',
          merchantId: 'Merchant ID',
          merchantIdHint: 'In your ABA PayWay merchant portal, e.g. ec000123.',
          apiKey: 'API key',
          apiKeyHint: 'Kept encrypted. Nobody can read it back, not even you.',
          apiKeyKeep: 'Saved. Leave empty to keep it, or type a new one.',
          show: 'Show',
          hide: 'Hide',
          sandbox: 'Test mode (sandbox)',
          sandboxHint: 'ABA’s test system: no real money. Turn off when ABA gives you live keys.',
          save: 'Save keys',
          saving: 'Saving…',
          connection: 'Connection',
          connectionNote: 'Check the keys with ABA before guests can use them.',
          test: 'Test connection',
          testing: 'Testing…',
          testOk: 'Connected',
          testFailed: 'Not connected',
          active: 'Guests can pay with ABA',
          activeOn: 'Guests see “Pay with KHQR / ABA” on their bill.',
          activeOff: 'Off: guests ask a staff member to pay. Test the connection first.',
          setupTitle: 'What to give ABA',
          setupNote: 'ABA only answers websites it knows. Send them these two lines.',
          steps: [
               'Ask ABA for a PayWay merchant account (sandbox first).',
               'Give ABA the domain and the callback URL below.',
               'Type the merchant ID and API key above, then Test connection.',
               'Turn on “Guests can pay with ABA”.',
          ],
          domain: 'Domain',
          callback: 'Callback URL',
          copy: 'Copy',
          copied: 'Copied',
     },
     errors: {
          required: 'Please fill this in.',
          tooLong: 'This is too long.',
          generic: 'Something went wrong. Please try again.',
          merchantInvalid: 'Use only letters, numbers, - and _.',
          apiKeyRequired: 'Type the API key ABA gave you.',
          testFirst: 'Test the connection first.',
     } satisfies Record<PaymentMethodsErrorCode, string>,
}

export type PaymentMethodsContent = typeof paymentMethods
