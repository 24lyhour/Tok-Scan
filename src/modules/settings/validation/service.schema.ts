/**
 * Settings → Kitchen & service: does this branch send orders to the Kitchen Display (off = counter
 * service: coffee shop, bakery), and does it seat guests at tables on the POS (off = guests sit
 * where they like)? Each switch saves the moment it is flipped (decided 2026-12-04). Settings → POS
 * uses the same: auto print, offline sending. Zod schema shared by the forms and the server action.
 */
import { z } from 'zod'

/** The branch's switches on this page */
export const SERVICE_SWITCHES = ['kitchenDisplay', 'posTables', 'guestPayFirst'] as const
export type ServiceSwitch = (typeof SERVICE_SWITCHES)[number]

/** Settings → POS (decided 2026-12-17): auto print the receipt, send offline sales by themselves */
export const POS_SWITCHES = ['autoPrintReceipt', 'offlineAutoSync'] as const
export type PosSwitch = (typeof POS_SWITCHES)[number]

/** Every branch switch that saves the moment it is flipped (Kitchen & service, POS) */
export const BRANCH_SWITCHES = [...SERVICE_SWITCHES, ...POS_SWITCHES] as const
export type BranchSwitch = (typeof BRANCH_SWITCHES)[number]

/** One switch flipped: which, and on or off */
export const serviceSwitchSchema = z.object({
     field: z.enum(BRANCH_SWITCHES),
     on: z.boolean(),
})
