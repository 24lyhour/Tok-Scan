/**
 * BROWSER-SAFE entry of the staff module: constants, Zod schemas and error codes only (no
 * server code), for client forms in OTHER modules. Inside this module, import relatively.
 */
export * from './collections/staff-members/constants'
export * from './collections/staff-shifts/constants'
export { STAFF_MEMBER_FIELDS, staffMemberSchema } from './validation/staff-member.schema'
export { isStaffErrorCode, STAFF_ERROR_CODES, validate as validateStaff } from './validation/errors'
export { asShiftReport } from './logic/shift-sales'
export {
     moneyTaken,
     type MoneyTaken,
     type TakenPayment,
     type TakenRefund,
} from './logic/money-taken'
export type * from './types'
