'use client'

import { APP_ROUTES } from '@/shared/config/app-routes'

/** A till's customer display: `/display?till=K7P2QX` */
export const customerDisplayPath = (till: string) =>
     `${APP_ROUTES.customerDisplay}?till=${encodeURIComponent(till)}`

/** One customer display window per POS: opening it again brings the same window back */
const WINDOW_NAME = 'tok-scan-customer-display'

/** The browser's screen list (Window Management API, Chrome / Edge; asks permission once) */
type ScreenDetails = {
     currentScreen: Screen
     screens: (Screen & { availLeft: number; availTop: number })[]
}

/**
 * Opens the customer display (/display) for an external monitor at the counter: on the other
 * screen when the browser can place windows (Chrome / Edge, with the cashier's permission), else
 * in its own window to drag there. Then the display's "Full screen" fills that monitor.
 */
export async function openCustomerDisplay(till: string) {
     const url = customerDisplayPath(till)
     try {
          const getScreens = (window as { getScreenDetails?: () => Promise<ScreenDetails> })
               .getScreenDetails
          if (getScreens) {
               const { screens, currentScreen } = await getScreens.call(window)
               const other = screens.find((s) => s !== currentScreen)
               if (other) {
                    const features = `left=${other.availLeft},top=${other.availTop},width=${other.availWidth},height=${other.availHeight}`
                    if (window.open(url, WINDOW_NAME, features)) return
               }
          }
     } catch {
          // Permission refused or not available: a plain window
     }
     window.open(url, WINDOW_NAME, 'width=1024,height=768')
}
