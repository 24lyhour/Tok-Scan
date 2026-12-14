/**
 * Error codes of the subscriptions module (Plan & billing). Zod schemas and server actions use
 * these codes — never English text; `src/i18n/<lang>/subscriptions.ts → errors` translates each.
 */
import { createValidator, type FormState } from '@/shared/lib/validation'

export const SUBSCRIPTIONS_ERROR_CODES = [
     'required',
     'tooLong',
     'generic',
     /** Paying by card: the payer's email / phone */
     /** Only the owner / an admin, in their own browser */
     'forbidden',
     /** Console: only tok-scan staff (this browser is signed in as a restaurant owner, or out) */
     'staffOnly',
     /** Not a plan a restaurant can choose itself (Chain: talk to sales) */
     'planInvalid',
     /** The restaurant uses more than that plan allows */
     'overLimit',
     /** The next period is already paid for this same plan */
     'booked',
     /** The next period is already paid with more than this plan costs (no refunds online) */
     'prepaidMore',
     /** Paying online isn't set up (tok-scan's ABA keys) */
     'abaOff',
     /** That way to pay is switched off by tok-scan (console → Payment methods) */
     'methodOff',
     /** ABA didn't answer with a QR */
     'abaFailed',
     /** The invoice is no longer waiting for payment */
     'notUnpaid',
     /** Auto-renew: a monthly plan at its full price only (ABA's fixed monthly amount) */
     'autoRenewMonthly',
     'autoRenewOn',
     /** Console → Payment gateways: letters, digits, - and _ only */
     'merchantInvalid',
     /** Console → Payment gateways: the first save needs the API key */
     'apiKeyRequired',
     /** Console → Payment gateways: switching on needs a successful Test connection */
     'testFirst',
] as const
export type SubscriptionsErrorCode = (typeof SUBSCRIPTIONS_ERROR_CODES)[number]

/** Is this text one of our codes? */
export const isSubscriptionsErrorCode = (value: unknown): value is SubscriptionsErrorCode =>
     SUBSCRIPTIONS_ERROR_CODES.some((code) => code === value)

/** Validate a schema → `{ ok, data }` or `{ ok: false, fieldErrors }`. */
export const validate = createValidator<SubscriptionsErrorCode>()

/** What the server actions return. */
export type SubscriptionsFormState<F extends string> = FormState<F, SubscriptionsErrorCode>
