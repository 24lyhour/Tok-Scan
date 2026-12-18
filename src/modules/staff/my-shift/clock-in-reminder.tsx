import type { Payload } from 'payload'

import { TranslationsProvider } from '@/i18n/provider'

import { openShiftOf } from '../server/shifts'
import { ClockInPopup } from './components/clock-in-popup'

/** On shift now (an expired shift is closed first) */
async function onShift(payload: Payload, staffId: number) {
     return (await openShiftOf(payload, staffId, Date.now())) !== null
}

/**
 * A staff device (decided 2026-12-18): the person signed in but hasn't clocked in (or forgot) — a
 * popup on every page (My shift too) sends them to Clock in. Nothing when they are on shift.
 */
export async function ClockInReminder({ payload, staffId }: { payload: Payload; staffId: number }) {
     if (await onShift(payload, staffId)) return null
     return (
          <TranslationsProvider namespaces={['staff']}>
               <ClockInPopup />
          </TranslationsProvider>
     )
}
