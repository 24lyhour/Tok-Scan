/**
 * BROWSER-SAFE entry of the ordering module: constants, pure logic, error codes — no server code.
 * For texts, client components and other modules. Inside this module, import relatively.
 */
export * from './collections/orders/constants'
export * from './collections/table-sessions/constants'
export {
     autoPrintsKitchen,
     forKitchenTicket,
     kitchenGets,
     kitchenPrintItems,
     type KitchenPrintItem,
     guestsPayFirst,
     usesKitchen,
     usesPosTables,
} from './logic/kitchen'
export { canMove, isActive, nextStatus, nextTap } from './logic/lifecycle'
export { shortOrderNumber, startOfRestaurantDay } from './logic/numbers'
export { tableStatusOf } from './logic/table-status'
export { lineTotal, orderTotals, taxesFor, type TaxSettings, type Totals } from './logic/totals'
export { isLate, LATE_AFTER_MINUTES, needsStaff } from './logic/urgency'
export { isEarlierVisit, isSettled, isStaleVisit, lastActivity } from './logic/visits'
export { ORDERING_ERROR_CODES, type OrderingErrorCode } from './validation/errors'

export { taxSettingsOf } from './logic/totals'
export type { OrderPadData } from './staff-order/data'
