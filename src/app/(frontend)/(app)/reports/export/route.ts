import { exportSalesSummary } from '@/modules/reports'

/** GET /reports/export — the Sales summary as an .xlsx file (same query as /reports, plus sheet=) */
export const GET = exportSalesSummary
