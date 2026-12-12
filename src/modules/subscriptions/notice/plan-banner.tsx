import { Sparkles } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'

import { cn } from '@/shared/lib/utils'

import { BTN_PAY } from '../billing/components/ui'

/**
 * The bar that says how the plan stands (guide p.26): brand green, or light red when the owner
 * must act now (trial ended, plan ended). One look for Plan & billing and the dashboard.
 */
export function PlanBanner({
     text,
     warn,
     action,
     testId = 'plan-banner',
}: {
     text: ReactNode
     warn: boolean
     action?: { label: string; href: string } | null
     testId?: string
}) {
     return (
          <div
               role={warn ? 'alert' : 'status'}
               data-testid={testId}
               className={cn(
                    'flex flex-wrap items-center gap-3 rounded-2xl px-5 py-4 text-sm',
                    warn ? 'bg-error/10 text-ink' : 'bg-brand-700 text-white',
               )}
          >
               <Sparkles
                    aria-hidden
                    className={cn('size-4 shrink-0', warn ? 'text-error' : 'text-saffron-300')}
               />
               <p className="min-w-0 flex-1 font-medium">{text}</p>
               {action && (
                    <Link href={action.href} className={cn(BTN_PAY, 'h-9')}>
                         {action.label}
                    </Link>
               )}
          </div>
     )
}
