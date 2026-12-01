import { Legend } from '@/shared/components/ui/legend'

import { TABLE_STATUS_STYLES, TABLE_STATUSES, type TableStatus } from '../status'

/** The table status colours with their names (under a floor plan or a table grid). */
export function TableStatusLegend({
     labels,
     className,
}: {
     labels: Record<TableStatus, string>
     className?: string
}) {
     return (
          <Legend
               className={className}
               items={TABLE_STATUSES.map((s) => ({
                    label: labels[s],
                    swatch: TABLE_STATUS_STYLES[s],
               }))}
          />
     )
}
