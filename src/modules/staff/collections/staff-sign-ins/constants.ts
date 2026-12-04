/**
 * How a PIN sign-in ended (decided 2026-12-04): Sign out / Switch staff, the next person signed in
 * on the device, the 12 h pass ran out, or the device left staff mode (Exit, or the owner signed it
 * out). Open = still signed in.
 */
export const SIGN_OUT_KINDS = ['signedOut', 'switched', 'expired', 'deviceEnded'] as const
export type SignOutKind = (typeof SIGN_OUT_KINDS)[number]

/** A PIN sign-in lasts this long (the staff pass, tenancy/auth device.ts MEMBER_HOURS) */
export const SIGN_IN_HOURS = 12
