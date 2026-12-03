/** Cash put into the drawer (change from the bank) or taken out (ice from the market) */
export const MOVEMENT_KINDS = ['in', 'out'] as const
export type MovementKind = (typeof MOVEMENT_KINDS)[number]

export const MOVEMENT_LIMITS = { reason: 120 } as const
