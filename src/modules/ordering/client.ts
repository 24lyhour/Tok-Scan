/**
 * CLIENT entry of the ordering module: client components that other modules' client components
 * render (`index.ts` would pull server code into the browser).
 */
// The POS order pad, for billing's register with no internet (billing offline/)
export { OrderPad, type PadTicket } from './staff-order/components/order-pad'
