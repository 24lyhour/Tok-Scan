/**
 * CLIENT entry of the billing module: client components that other modules' pages render
 * (`index.ts` would pull server code into the browser).
 */
// "Print on this device" + Print a test page, for Settings → Printer
export { DevicePrinterControls } from './receipt/components/device-printer-card'
