/**
 * The <head> script that saves the browser's install offer before React starts (server-safe:
 * the root layout imports it). The "Install" button reads it with `useInstallPrompt`
 * (install-prompt.ts).
 */
export const INSTALL_PROMPT_SAVED = '__tokInstallPrompt'

/** Sent when the saved offer is used up (it opens only once) */
export const INSTALL_PROMPT_CHANGED = 'tok-install-prompt'

export const INSTALL_PROMPT_SCRIPT = `(function(){var w=window;w.addEventListener('beforeinstallprompt',function(e){w.${INSTALL_PROMPT_SAVED}=e});w.addEventListener('appinstalled',function(){w.${INSTALL_PROMPT_SAVED}=null})})()`
