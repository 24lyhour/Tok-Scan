import type { Metadata } from 'next'

import { getMessages } from '@/i18n/messages'
import { getTranslations } from '@/i18n/server'
import { localeCodes } from '@/shared/i18n/locales'

import { OfflineRegister } from './components/offline-register'

export async function offlinePosMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('billing')
     return { title: m.offline.metaTitle, robots: { index: false } }
}

/**
 * /pos-offline — the POS with no internet (decided 2026-12-16; OfflineRegister). The same page
 * for everyone (nothing about the restaurant or who is signed in), so the service worker can keep
 * one copy: the restaurant's menu comes from this device's storage, saved by the POS.
 */
export function OfflinePosPage() {
     const messages = Object.fromEntries(
          localeCodes.map((locale) => [
               locale,
               getMessages(locale, ['common', 'billing', 'ordering', 'staff']),
          ]),
     ) as Parameters<typeof OfflineRegister>[0]['messages']
     return <OfflineRegister messages={messages} />
}
