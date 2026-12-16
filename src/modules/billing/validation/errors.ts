/** Billing error codes — translated in src/i18n/<lang>/billing.ts → errors. */
import { createValidator, type FormState } from '@/shared/lib/validation'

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
     /** Cash: the branch's drawer isn't open */
     | 'drawerClosed'
     /** "Open drawer" while it is already open (another device) */
     | 'drawerOpen'
     /** Pay out more than the drawer should hold */
     | 'notEnoughCash'
     /** Change in Riel: the drawer hasn't that much Riel */
     | 'notEnoughRiel'
     /** Close drawer: more left for the next shift than was counted */
     | 'leftTooMuch'
     /** Open from the last shift: someone took that cash on meanwhile (another device) */
     | 'carryTaken'
     /** Forms */
     | 'required'
     | 'tooLong'
     | 'amountInvalid'
     /** Cash drawer: an amount left empty — type it, even 0 */
     | 'amountRequired'
     /** Closing with a difference: say why */
     | 'noteRequired'
     /** Approval (🛡): a PIN is needed / wrong / too many wrong tries / that person may not */
     | 'pinRequired'
     | 'pinWrong'
     | 'pinLocked'
     | 'notAllowed'
     /** Discount: not 0–100 % */
     | 'discountInvalid'
     /** Void: the order is already finished or cancelled */
     | 'notVoidable'
     /** POS Edit / Cancel: the bill changed meanwhile (another device) — look again */
     | 'billChanged'
     /** Refund: more than what is left of the payment */
     | 'tooMuch'
     /** KHQR / card / other: the wallet or reference is needed (Other) */
     | 'referenceRequired'
     /** Move table: not a free table of this branch (or the same table) */
     | 'tableInvalid'
     /** Move table onto guests: either bill has a discount (it would cover the other's dishes) */
     | 'mergeDiscount'
     /** Take payment: the guest is paying this visit online (ABA) — wait, or they change method */
     | 'onlinePending'
     /** Guest Pay: online payment isn't switched on for this restaurant */
     | 'onlineOff'
     /** Guest Pay: ABA didn't give a QR code (keys, network) */
     | 'onlineFailed'
     /** The owner switched this method off (Payments (sidebar)): guest chooser, or the POS */
     | 'methodOff'
     /** Take payment: the counter's ABA QR couldn't be cancelled (ABA not reached) — it still waits */
     | 'qrCancelFailed'

/** Validate any billing form schema → `{ ok, data }` or `{ ok: false, fieldErrors }`. */
export const validate = createValidator<BillingErrorCode>()

/** What every billing form action returns. */
export type BillingFormState<F extends string> = FormState<F, BillingErrorCode>
