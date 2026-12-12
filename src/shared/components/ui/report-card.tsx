import type { ReactNode } from 'react'

import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card'
import { cn } from '@/shared/lib/utils'

/** A titled card (dashboard, reports, console): title, an optional note or link on the right, content */
export function ReportCard({
     title,
     action,
     children,
     className,
}: {
     title: string
     action?: ReactNode
     children: ReactNode
     className?: string
}) {
     return (
          <Card className={cn('gap-4 rounded-2xl py-5 ring-line', className)}>
               <CardHeader className="px-5">
                    <CardTitle className="text-base font-semibold text-ink">{title}</CardTitle>
                    {action && <CardAction className="text-xs text-ink-3">{action}</CardAction>}
               </CardHeader>
               <CardContent className="px-5">{children}</CardContent>
          </Card>
     )
}
