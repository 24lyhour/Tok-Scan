'use client'

import { useTranslations } from '@/i18n/client'
import { TokScanTable, type TableColumn } from '@/shared/components/tok-scan-table'
import { formatDateTime } from '@/shared/i18n/format'
import { pickText, type TranslatedText } from '@/shared/i18n/translated-text'
import { cn } from '@/shared/lib/utils'

import type { StockUnit } from '../collections/stock-items/constants'
import type { StockMovementRow } from '../types/stock'

const qty = (v: number) => v.toLocaleString('en-US', { maximumFractionDigits: 3 })
const signed = (v: number) => (v > 0 ? `+${qty(v)}` : qty(v))

/**
 * Stock ledger lines (Module 17 spec §3.3) in the shared tok-scan table: when, kind, item, location,
 * reason (or receipt / order number), + / − in the item's unit, who. Shared by the Stock tab (the
 * latest lines) and the Movements tab (paged on the server: `paged={false}`).
 */
export function MovementsTable({
     movements,
     items,
     locations,
     paged = true,
}: {
     movements: StockMovementRow[]
     items: ReadonlyMap<number, { name: TranslatedText; baseUnit: StockUnit }>
     locations: ReadonlyMap<number, string>
     paged?: boolean
}) {
     const { m, locale } = useTranslations('inventoryStock')
     const units = useTranslations('inventoryStockItems').m.units
     const columns: TableColumn<StockMovementRow>[] = [
          {
               id: 'at',
               header: m.ledger.at,
               className: 'whitespace-nowrap text-ink-3',
               cell: (mv) => formatDateTime(mv.at, locale),
          },
          {
               id: 'kind',
               header: m.ledger.kind,
               cell: (mv) => (
                    <span className="rounded-full bg-paper px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-ink-2">
                         {m.kinds[mv.kind]}
                    </span>
               ),
          },
          {
               id: 'item',
               header: m.ledger.item,
               cell: (mv) => {
                    const item = items.get(mv.item)
                    return (
                         <span className="font-medium text-ink">
                              {item ? pickText(item.name, locale) : '—'}
                         </span>
                    )
               },
          },
          {
               id: 'location',
               header: m.ledger.location,
               className: 'text-ink-2',
               cell: (mv) => locations.get(mv.location) ?? '—',
          },
          {
               id: 'reason',
               header: m.ledger.reason,
               className: 'text-ink-2',
               cell: (mv) => mv.reason ?? '',
          },
          {
               id: 'quantity',
               header: m.ledger.quantity,
               align: 'right',
               cell: (mv) => {
                    const item = items.get(mv.item)
                    return (
                         <span
                              className={cn(
                                   'font-semibold whitespace-nowrap',
                                   mv.quantity < 0 ? 'text-error' : 'text-brand-700',
                              )}
                         >
                              {signed(mv.quantity)} {item ? units[item.baseUnit] : ''}
                         </span>
                    )
               },
          },
          {
               id: 'by',
               header: m.ledger.by,
               className: 'text-ink-3',
               cell: (mv) => mv.by,
          },
     ]
     return (
          <TokScanTable
               columns={columns}
               rows={movements}
               rowKey={(mv) => mv.id}
               empty={m.movements.empty}
               caption={m.ledger.caption}
               paged={paged}
          />
     )
}
