import { Banknote, CreditCard, type LucideIcon, QrCode } from 'lucide-react'

import { CARD_SCHEMES, PAYMENT_LOGOS, type PaymentMethodOption } from '@/shared/components/payment'

import { type GuestPayMethod, isOnlinePayMethod } from '../collections/payment-methods/constants'

/** Each guest payment method's icon — where it has no logo of its own */
export const GUEST_PAY_ICONS: Record<GuestPayMethod, LucideIcon> = {
     khqr: QrCode,
     card: CreditCard,
     cash: Banknote,
}

/** ABA's logo tiles (their merchant guideline) — the same on the bill, the checkout and Payments */
export const GUEST_PAY_LOGOS: Partial<Record<GuestPayMethod, string>> = {
     khqr: PAYMENT_LOGOS.abaKhqr,
     card: PAYMENT_LOGOS.cards,
}

/**
 * The picker's rows for what this restaurant offers (guide S08, ABA's style): ABA KHQR first and
 * "Fastest", the card row with the Visa · Mastercard · UnionPay · JCB logos; KHQR / ABA Pay can't
 * be picked while `onlineReady` is false (not everything served yet). `badges`: a tag on a row
 * ("Bill requested").
 */
export const guestPayOptions = (
     choices: readonly GuestPayMethod[],
     copy: {
          names: Record<GuestPayMethod, string>
          hints: Record<GuestPayMethod, string>
          fastest: string
     },
     onlineReady = true,
     badges: Partial<Record<GuestPayMethod, string>> = {},
): PaymentMethodOption<GuestPayMethod>[] =>
     choices.map((id) => ({
          id,
          label: copy.names[id],
          hint: copy.hints[id],
          logo: GUEST_PAY_LOGOS[id],
          icon: GUEST_PAY_ICONS[id],
          brands: id === 'card' ? { src: PAYMENT_LOGOS.cardSchemes, alt: CARD_SCHEMES } : undefined,
          badge: badges[id] ?? (id === 'khqr' ? copy.fastest : undefined),
          disabled: isOnlinePayMethod(id) && !onlineReady,
     }))
