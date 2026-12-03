/** Billing error codes — translated in src/i18n/<lang>/billing.ts → errors. */
export type BillingErrorCode =
     | 'generic'
     /** An order is still waiting, cooking or ready to serve */
     | 'notReady'
     /** No served order left to bill */
     | 'nothingToPay'
     /** Received less than the total */
     | 'notEnough'
     /** These orders were just paid (another device, or a second tap) */
     | 'alreadyPaid'
     /** The guest's QR link no longer works */
     | 'invalidTable'
