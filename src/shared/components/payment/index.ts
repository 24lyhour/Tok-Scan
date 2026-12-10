/**
 * Payment UI building blocks — reusable by any feature that takes a payment (the guest's bill and
 * checkout, the POS, the customer display, later the subscription): they know nothing of bills or
 * orders. The caller talks to the server; these show it.
 */
export { CustomerQrScreen } from './customer-qr-screen'
export { isInAppBrowser, useInAppBrowser } from './in-app-browser'
export { KhqrCode } from './khqr-code'
export { KhqrPayCard } from './khqr-pay-card'
export { PaymentMethodPicker, type PaymentMethodOption } from './payment-method-picker'
export { CARD_SCHEMES, PAYMENT_LOGOS, PaymentMethodTile } from './payment-method-tile'
export { mmss, useCountdown } from './use-countdown'
export { usePaymentStatus } from './use-payment-status'
