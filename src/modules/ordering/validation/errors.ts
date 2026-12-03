/**
 * Every ordering error code (Module 1). Zod schemas and server actions return these codes — never
 * English text; `src/i18n/<lang>/ordering.ts → errors` translates each one.
 */
export const ORDERING_ERROR_CODES = [
     /** The QR code is old or wrong */
     'invalidTable',
     /** Restaurant or branch not open */
     'unavailable',
     /** A dish is sold out, or not on this table's menu right now */
     'dishUnavailable',
     /** Required option missing, or a choice that doesn't exist */
     'optionsInvalid',
     /** Too many orders from this table in a short time */
     'tooMany',
     'emptyCart',
     /** Staff: that status change isn't allowed (e.g. cancel after cooking started) */
     'statusInvalid',
     /** Staff: "Close table" while an order is still waiting, cooking or ready to serve */
     'tableBusy',
     /** Staff: "Close table" with served orders not paid yet — take payment (Module 3) */
     'unpaid',
     'generic',
] as const
export type OrderingErrorCode = (typeof ORDERING_ERROR_CODES)[number]
