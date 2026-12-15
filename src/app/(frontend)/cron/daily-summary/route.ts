// GET /cron/daily-summary — Vercel Cron, once a day: each branch's day that is over goes to Telegram
export { dailySummaryCron as GET } from '@/modules/reports'

export const dynamic = 'force-dynamic'
