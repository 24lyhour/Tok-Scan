/**
 * A table's live status on the floor plans (guide p.19), from its open visit and orders, pure:
 *   no visit → available · a new order waiting → ordering · orders in → occupied ·
 *   bill requested → awaiting
 */
import type { TableStatus } from '@/modules/tables/rules'

import type { OrderStatus } from '../collections/orders/constants'
import type { SessionStatus } from '../collections/table-sessions/constants'

export function tableStatusOf(
     session: { status: SessionStatus } | null,
     orderStatuses: readonly OrderStatus[],
): TableStatus {
     if (!session || session.status === 'closed') return 'available'
     if (session.status === 'awaiting_payment') return 'awaiting'
     return orderStatuses.includes('pending') ? 'ordering' : 'occupied'
}
