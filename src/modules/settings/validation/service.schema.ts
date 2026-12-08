/**
 * Settings → Kitchen & service: does this branch send orders to the Kitchen Display (off = counter
 * service: coffee shop, bakery), and does it seat guests at tables on the POS (off = guests sit
 * where they like)? Each switch saves the moment it is flipped (decided 2026-12-04). Zod schema
 * shared by the form and the server action.
 */
import { z } from 'zod'

/** The branch's switches on this page */
export const SERVICE_SWITCHES = ['kitchenDisplay', 'posTables', 'guestPayFirst'] as const
export type ServiceSwitch = (typeof SERVICE_SWITCHES)[number]

/** One switch flipped: which, and on or off */
export const serviceSwitchSchema = z.object({
     field: z.enum(SERVICE_SWITCHES),
     on: z.boolean(),
})
