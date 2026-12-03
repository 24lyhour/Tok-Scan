/**
 * The kitchen display's look (guide p.13 + p.28), shared by the board and its tickets. Colours are
 * the design tokens only: saffron = new, progress (purple) = preparing, kds-ready (teal) = ready.
 */
import type { KitchenColumn } from '../../logic/kitchen'

/** Per column: the dot, the ticket's top rule and the table tag (never white text on saffron) */
export const TONE: Record<KitchenColumn, { dot: string; rule: string; tag: string }> = {
     new: { dot: 'bg-saffron-500', rule: 'border-saffron-500', tag: 'bg-saffron-500 text-ink' },
     preparing: { dot: 'bg-progress', rule: 'border-progress', tag: 'bg-progress text-white' },
     ready: { dot: 'bg-kds-ready', rule: 'border-kds-ready', tag: 'bg-kds-ready text-white' },
}

/** Notes and allergies: amber bars (guide p.13) */
export const NOTE =
     'mt-1 block rounded-md border-l-4 border-saffron-500 bg-saffron-500/15 px-2 py-1 text-sm font-semibold text-saffron-300'

/** Big, glove-friendly buttons (guide p.3 / p.28: 52–56 px) */
export const BUTTON =
     'inline-flex h-14 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 text-base font-bold text-white outline-none focus-visible:ring-4 focus-visible:ring-white/60 data-focus-visible:ring-4 data-focus-visible:ring-white/60 disabled:cursor-default disabled:opacity-50'
