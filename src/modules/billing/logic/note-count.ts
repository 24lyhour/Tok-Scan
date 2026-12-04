/**
 * The note counter of "Close drawer" (decision 2026-12-04): the cashier types how many of each note
 * is in the drawer and the total adds itself up — the cash is still counted by hand, only the sum
 * is automatic. Pure; dollars exact to the cent, Riel whole.
 */
import type { CashCurrency } from '../collections/cash-movements/constants'

/** The notes in use in Cambodia, largest first (US coins are not used: small change is Riel) */
export const NOTES: Record<CashCurrency, readonly number[]> = {
     USD: [100, 50, 20, 10, 5, 2, 1],
     KHR: [200_000, 100_000, 50_000, 20_000, 10_000, 5_000, 2_000, 1_000, 500, 200, 100],
}

/** How many of each note (typed text, as in the form), plus anything else (coins, a rare note) */
export type NoteCount = { notes: Readonly<Record<number, string>>; other: string }

export const emptyNoteCount = (): NoteCount => ({ notes: {}, other: '' })

/** "12" → 12; empty, negative, broken or fractional → 0 (a count of notes is whole) */
export const noteQuantity = (text: string | undefined): number => {
     const n = Number((text ?? '').trim())
     return Number.isInteger(n) && n > 0 ? n : 0
}

/** "1,250.5" → 1250.5; empty / broken / negative → 0 */
export const otherAmount = (text: string): number => {
     const n = Number(text.replace(/,/g, '').trim())
     return Number.isFinite(n) && n > 0 ? n : 0
}

/** Has the cashier typed anything at all? (then the total is theirs, even if it is 0) */
export const noteCountTouched = (count: NoteCount): boolean =>
     count.other.trim() !== '' || Object.values(count.notes).some((v) => v.trim() !== '')

/** The total of a note count: Σ note × quantity + other — cents for dollars, whole Riel */
export function noteTotal(count: NoteCount, currency: CashCurrency): number {
     const notes = NOTES[currency].reduce(
          (sum, note) => sum + note * noteQuantity(count.notes[note]),
          0,
     )
     const total = notes + otherAmount(count.other)
     return currency === 'USD'
          ? Math.round((total + Number.EPSILON) * 100) / 100
          : Math.round(total)
}
