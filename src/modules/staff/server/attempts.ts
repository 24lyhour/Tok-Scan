import 'server-only'

/**
 * Wrong PINs per device (Module 12 spec §3): after 5 wrong tries the pad locks for 60 s. Kept in
 * this server's memory — enough to stop guessing on a shared tablet (10 000 PINs at 5 per minute
 * is more than a day); a pass is needed before any PIN is even tried.
 */
const MAX_TRIES = 5
const LOCK_MS = 60_000
const tries = new Map<string, { count: number; lockedUntil: number }>()

/** Seconds left of a lock on this device (0 = may try) */
export function lockedFor(deviceId: string, now = Date.now()): number {
     const entry = tries.get(deviceId)
     return entry && entry.lockedUntil > now ? Math.ceil((entry.lockedUntil - now) / 1000) : 0
}

/** A wrong PIN: true when this one locked the pad */
export function wrongPin(deviceId: string, now = Date.now()): boolean {
     const entry = tries.get(deviceId) ?? { count: 0, lockedUntil: 0 }
     entry.count += 1
     const locks = entry.count >= MAX_TRIES
     if (locks) {
          entry.count = 0
          entry.lockedUntil = now + LOCK_MS
     }
     tries.set(deviceId, entry)
     return locks
}

/** A right PIN clears the count */
export const rightPin = (deviceId: string) => tries.delete(deviceId)
