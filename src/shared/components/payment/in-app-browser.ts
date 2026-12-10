'use client'

import { useSyncExternalStore } from 'react'

/**
 * An app's own browser (a WebView: Facebook, Messenger, Instagram, LINE, WeChat, TikTok, an
 * Android app's WebView…). ABA's guideline: open its app link with the phone itself, never from a
 * WebView — there it may not open, or open wrongly ("Invalid QR"). Telegram on iPhone uses Safari's
 * own view: not matched.
 */
const IN_APP_BROWSER =
     /FBAN|FBAV|FB_IAB|FBIOS|Messenger|Instagram|Line\/|MicroMessenger|BytedanceWebview|musical_ly|TikTok|Snapchat|Twitter|; wv\)/i

export const isInAppBrowser = (userAgent: string) => IN_APP_BROWSER.test(userAgent)

const noSubscribe = () => () => {}

/** On this phone, is the page inside an app's own browser? (false on the server) */
export function useInAppBrowser(): boolean {
     return useSyncExternalStore(
          noSubscribe,
          () => isInAppBrowser(navigator.userAgent),
          () => false,
     )
}
