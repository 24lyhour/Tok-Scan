import { TranslationsProvider } from '@/i18n/provider'

import { OfflineKeeper } from './components/offline-keeper'

/**
 * What was done on the POS with no internet, sent from another page too (decided 2026-12-17:
 * My shift) — the same keeper as on the POS, without saving the POS's copy: back online it sends
 * the waiting sales, tables and My shift taps, and shows how many wait and why.
 */
export function OfflineSync() {
     return (
          <TranslationsProvider namespaces={['billing']}>
               <OfflineKeeper snapshot={null} />
          </TranslationsProvider>
     )
}
