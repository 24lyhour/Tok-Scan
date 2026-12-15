/**
 * Module 11 — Dashboard & Sales Reports (guide p.8, p.16). Read-only: it never writes data, it
 * reads orders (and, with Module 3, payments) and turns them into numbers.
 *
 *   logic/    pure, tested: today's sales, % vs the same time yesterday, avg. ticket, best sellers
 *   server/   loadDashboard — one branch's numbers + live table status, read as the owner
 *             loadSalesReport — the Sales Reports page's numbers for a period
 *   sales-summary/  the finance tabs, one toolbar (days, branch, Export to Excel with a preview):
 *                   /reports (Summary) · /reports/transactions · /reports/staff · /reports/items ·
 *                   /reports/journal; the .xlsx at /reports/export
 *   analytics/      /dashboard/analytics (Dashboard → Analytics) — charts: net sales by day,
 *                   top products, peak hours
 *   server/daily-summary  the daily sales summary on Telegram, with the day's Excel file:
 *                   /cron/daily-summary (each branch's day once it is over) and "Send today's
 *                   summary" (Settings → Notifications)
 *
 * The dashboard is live: its sales are what guests ORDERED today. The Sales Reports are the
 * books: served orders only (gross → net → total collected). With Billing & Payments both become
 * paid amounts. The dashboard page itself lives in `workspace/dashboard` and only shows numbers.
 */
export { loadDashboard, type DashboardData } from './server/dashboard'
export { AnalyticsPage, analyticsMetadata } from './analytics/page'
export { SalesSummaryPage, salesSummaryMetadata } from './sales-summary/page'
export { exportSalesSummary } from './sales-summary/export'
export { dailySummaryCron, sendSummaryNow } from './server/daily-summary'
export type { BestSeller, SalesMetrics } from './logic/sales-metrics'
