// GET /cron/exchange-rate — Vercel Cron, once a day: automatic exchange rates follow the market
export { exchangeRateCron as GET } from '@/modules/payment-methods'

export const dynamic = 'force-dynamic'
