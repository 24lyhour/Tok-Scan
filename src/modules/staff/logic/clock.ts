/** Restaurant clock (Phnom Penh, UTC+7 all year), pure: "14:05" and "2026-12-02" of a moment */
const OFFSET_MS = 7 * 3600_000

export const clockOf = (ms: number) => new Date(ms + OFFSET_MS).toISOString().slice(11, 16)
export const dayOf = (ms: number) => new Date(ms + OFFSET_MS).toISOString().slice(0, 10)

/** 465 → { h: 7, m: 45 } */
export const hoursAndMinutes = (minutes: number) => ({
     h: Math.floor(Math.max(0, minutes) / 60),
     m: Math.max(0, minutes) % 60,
})
