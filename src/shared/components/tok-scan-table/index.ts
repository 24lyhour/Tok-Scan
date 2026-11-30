/**
 * tok-scan table — reusable for every list (organizations, orders, invoices, payments, staff…).
 * Data-free: the page passes rows, columns, texts and links. Server-rendered; filters and pages
 * live in the URL (helpers: @/shared/lib/list-query).
 *
 * Start with <TokScanList> — tabs + search + filters + pages in one block (see list.tsx):
 *
 *   <TokScanList tabs={…} search={…} filters={…} pagination={…}>
 *        <TokScanTable …/>
 *   </TokScanList>
 *
 * The parts, for a layout TokScanList doesn't cover:
 *
 *   <TableCard>
 *        <TableTabs …/>          status tabs with counts
 *        <TableSearch …>         search (+ <TableToolButton> for filters / CSV)
 *        <TokScanTable …/>       the table
 *        <TablePagination …/>    "Showing 1–10 of 141" + pages
 *   </TableCard>
 */
export { TokScanList } from './list'
export { TableCard, TokScanTable, type TableColumn } from './table'
export { TablePagination, visiblePages } from './table-pagination'
export { TableSearch, TableToolButton } from './table-search'
export { TableTabs, type TableTab } from './table-tabs'
