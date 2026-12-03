/**
 * The POS keypad (guide p.14: 1–9, ".", 0, ⌫) on the cash Received amount, pure.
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
