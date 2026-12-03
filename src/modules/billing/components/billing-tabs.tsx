import { ReceiptText, Wallet } from 'lucide-react'

import { getTranslations } from '@/i18n/server'
import { PageTabs } from '@/shared/components/ui/page-tabs'
import { APP_ROUTES } from '@/shared/config/app-routes'

/** Top of the Billing pages: Take payment · Cash drawer */
export async function BillingTabs({ active }: { active: 'pay' | 'drawer' }) {
     const { m } = await getTranslations('billing')
     return (
          <PageTabs
               label={m.tabs.label}
               active={active}
               tabs={[
                    { id: 'pay', label: m.tabs.pay, href: APP_ROUTES.billing, icon: ReceiptText },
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
