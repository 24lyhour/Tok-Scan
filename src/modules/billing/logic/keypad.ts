/**
 * The POS keypad (guide p.14: 1–9, ".", 0, ⌫) on the cash Received amounts (dollars, Riel), pure.
 */
export const KEYPAD_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'back'] as const
export type KeypadKey = (typeof KEYPAD_KEYS)[number]

/** One tap: digits, one dot, at most 2 decimals and 5 whole digits ($99,999.99); ⌫ removes one */
export function pressKey(value: string, key: KeypadKey): string {
     if (key === 'back') return value.slice(0, -1)
     if (key === '.') return value.includes('.') ? value : `${value || '0'}.`
     const [whole = '', decimals] = value.split('.')
     if (decimals !== undefined) return decimals.length >= 2 ? value : value + key
     if (whole.length >= 5) return value
     return whole === '0' ? key : value + key
}

/** Riel: whole numbers only (the dot does nothing), at most ៛999,999,999 */
export function pressRielKey(value: string, key: KeypadKey): string {
     if (key === 'back') return value.slice(0, -1)
     if (key === '.' || value.length >= 9) return value
     return value === '0' ? key : value + key
}
