import type { AbaWebCheckout } from '../logic/aba'

/**
 * ABA PayWay's checkout plugin in the guest's browser (ABA's website guideline, decided
 * 2026-12-10): ABA's own window — a bottom sheet on a phone, which opens ABA Mobile; a popup with
 * ABA's QR on a computer. Its script, as ABA publishes it; whether the payment is sandbox or live
 * comes from the signed form's address (`formUrl`), not from the script. Browser only.
 */
const ABA_CHECKOUT_SCRIPT = 'https://checkout.payway.com.kh/plugins/checkout2-0.js'

/** How long to wait for ABA's script (it loads its parts in about a second) */
const READY_MS = 12_000

type AbaPayway = {
     checkout: (
          data: Record<string, unknown> & {
               onSuccess?: (data: unknown) => void
               onError?: (data: unknown) => void
          },
     ) => void
}

/**
 * ABA's script declares `const AbaPayway` at its top level: a global name, not a `window` property
 * (checked 2026-12-10) — read by that name, as ABA's own sample page does
 */
const readAbaPayway = new Function(
     'return typeof AbaPayway === "undefined" ? undefined : AbaPayway',
) as () => AbaPayway | undefined

let loading: Promise<AbaPayway> | null = null

/** ABA's plugin, loaded once per page; rejected when it can't be loaded in time */
function abaPayway(): Promise<AbaPayway> {
     const ready = readAbaPayway()
     if (ready) return Promise.resolve(ready)
     if (loading) return loading
     loading = new Promise<AbaPayway>((resolve, reject) => {
          const fail = (why: string) => {
               loading = null
               reject(new Error(why))
          }
          if (!document.querySelector(`script[src="${ABA_CHECKOUT_SCRIPT}"]`)) {
               const script = document.createElement('script')
               script.src = ABA_CHECKOUT_SCRIPT
               script.async = true
               script.onerror = () => fail('ABA checkout script failed to load')
               document.head.appendChild(script)
          }
          // The script adds AbaPayway once its own parts are in (about a second)
          const started = Date.now()
          const wait = () => {
               const plugin = readAbaPayway()
               if (plugin) resolve(plugin)
               else if (Date.now() - started > READY_MS) fail('ABA checkout not ready')
               else window.setTimeout(wait, 150)
          }
          wait()
     })
     return loading
}

/** Starts loading ABA's plugin early (the bill offers ABA KHQR), so Pay opens it at once */
export function preloadAbaCheckout(): void {
     void abaPayway().catch(() => undefined)
}

/**
 * Opens ABA's checkout window with the purchase tok-scan's server signed. Resolves once it is
 * opened; rejects when ABA's plugin can't be loaded (the caller says so and keeps the bill).
 * `onPaid`: ABA's window reports success (tok-scan still confirms with ABA itself).
 */
export async function openAbaCheckout(
     web: AbaWebCheckout,
     { onPaid, onError }: { onPaid?: () => void; onError?: () => void } = {},
): Promise<void> {
     const plugin = await abaPayway()
     plugin.checkout({
          form_url: web.formUrl,
          ...web.fields,
          onSuccess: () => onPaid?.(),
          onError: () => onError?.(),
     })
}
