// GET /cron/subscriptions — Vercel Cron, once a day: booked plan changes switch on, stale invoices void
export { subscriptionsCron as GET } from '@/modules/subscriptions'

export const dynamic = 'force-dynamic'
