/** Why money went back to a guest (guide p.12 "Dish returned — wrong order") */
export const REFUND_REASONS = ['wrongOrder', 'quality', 'overcharged', 'other'] as const
export type RefundReason = (typeof REFUND_REASONS)[number]

export const REFUND_LIMITS = { note: 120 } as const
