import { Calculator, ClipboardList, ListOrdered, ReceiptText, Wallet } from 'lucide-react'

import { getTranslations } from '@/i18n/server'
import { getOrgContext } from '@/modules/tenancy'
import { PageTabs } from '@/shared/components/ui/page-tabs'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { localizeDigits } from '@/shared/i18n/format'

import { loadCounterCounts } from '../server/counter-counts'

/**
 * Top of the counter pages: POS · Orders (the Orders page) · Paid today · Transactions (today's
 * orders) · Cash drawer, each with
 * its count — tables with guests, orders in progress, invoices paid today.
 */
export async function BillingTabs({
     active,
     className,
}: {
     active: 'pos' | 'orders' | 'pay' | 'transactions' | 'drawer'
     /** The POS puts them in its own sticky row, beside its tools */
     className?: string
}) {
     const [{ m, locale }, counts] = await Promise.all([
          getTranslations('billing'),
          getOrgContext().then(loadCounterCounts),
     ])
     const count = (n: number) => localizeDigits(n, locale)
     return (
          <PageTabs
               label={m.tabs.label}
               active={active}
               className={className}
               tabs={[
                    {
                         id: 'pos',
                         label: m.tabs.pos,
                         href: APP_ROUTES.pos,
                         icon: Calculator,
                         count: count(counts.pos),
                    },
                    {
                         id: 'orders',
                         label: m.tabs.orders,
                         href: APP_ROUTES.orders,
                         icon: ClipboardList,
                         count: count(counts.orders),
                    },
                    {
                         id: 'pay',
                         label: m.tabs.pay,
                         href: APP_ROUTES.billing,
                         icon: ReceiptText,
                         count: count(counts.pay),
                    },
                    {
                         id: 'transactions',
                         label: m.tabs.transactions,
                         href: APP_ROUTES.counterTransactions,
                         icon: ListOrdered,
                    },
                    {
                         id: 'drawer',
                         label: m.tabs.drawer,
                         href: APP_ROUTES.cashDrawer,
                         icon: Wallet,
                    },
               ]}
          />
     )
}
