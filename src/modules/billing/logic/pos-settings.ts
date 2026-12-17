/**
 * Settings → Printer and Offline (decided 2026-12-17), pure: the branch's printer and offline switches, read the
 * same way on the server, the POS and the offline POS.
 */

/** The receipt prints by itself as soon as a bill is paid (off by default: tap Print receipt) */
export const autoPrintsReceipt = (outlet: { autoPrintReceipt?: boolean | null }) =>
     outlet.autoPrintReceipt === true

/** Offline sales are sent by themselves once the internet is back (on by default) */
export const autoSendsOffline = (outlet: { offlineAutoSync?: boolean | null }) =>
     outlet.offlineAutoSync !== false
