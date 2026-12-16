import { useSyncExternalStore } from 'react'

import {
     INSTALL_PROMPT_CHANGED as CHANGED,
     INSTALL_PROMPT_SAVED as SAVED,
} from './install-prompt-script'

/**
 * The browser's install offer (Chrome / Edge: `beforeinstallprompt`), for an "Install" button.
 *
 * The browser sends the offer once per page load, often before React has started. So a tiny
 * script in the page's <head> (install-prompt-script.ts, in the root layout) saves it on
 * `window` right away, and `useInstallPrompt` reads it whenever the button appears.
 * The script never calls preventDefault: the browser keeps its own install offer (e.g. Android's
 * banner) as well.
 */
export type InstallPromptEvent = Event & {
     prompt: () => Promise<void>
     userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

type WithSaved = Window & { [SAVED]?: InstallPromptEvent | null }

function subscribe(onChange: () => void) {
     // Added after the <head> script's listeners, so the offer is already saved when these run
     const events = ['beforeinstallprompt', 'appinstalled', CHANGED]
     events.forEach((name) => window.addEventListener(name, onChange))
     return () => events.forEach((name) => window.removeEventListener(name, onChange))
}

const saved = () => (window as WithSaved)[SAVED] ?? null

/**
 * The install offer, or null (no offer: already installed, Safari, Firefox, the server).
 * `install()` opens the browser's install window; the offer is then used up.
 */
export function useInstallPrompt() {
     const offer = useSyncExternalStore(subscribe, saved, () => null)
     const install = async () => {
          const current = saved()
          if (!current) return
          ;(window as WithSaved)[SAVED] = null
          window.dispatchEvent(new Event(CHANGED))
          await current.prompt().catch(() => {})
     }
     return { canInstall: offer !== null, install }
}
