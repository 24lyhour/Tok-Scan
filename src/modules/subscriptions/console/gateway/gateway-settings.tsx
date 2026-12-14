import { TranslationsProvider } from '@/i18n/provider'
import { abaFakeMode } from '@/modules/payment-methods'
import { getCurrentUser, getPublicOrigin } from '@/modules/tenancy'

import { PLAN_ABA_CALLBACK_PATH } from '../../server/invoices'
import { savedPlanMethods } from '../../logic/pay-methods'
import { loadTokscanBilling } from '../../server/tokscan-aba'
import { GatewayForm, type GatewayView } from './form'

/**
 * Console → Payment gateways: tok-scan's OWN ABA account, where restaurants pay their plan (never
 * a restaurant's account), and the bank-transfer details owners see. Server component — the
 * console page has already checked it is tok-scan staff; the actions check again.
 */
export async function TokscanGatewaySettings() {
     const { payload, staff } = await getCurrentUser()
     if (!staff) return null
     const billing = await loadTokscanBilling(payload)
     const origin = await getPublicOrigin()
     const view: GatewayView = {
          merchantId: billing.abaMerchantId ?? '',
          hasKey: !!billing.abaApiKey,
          sandbox: billing.abaSandbox ?? true,
          active: !!billing.abaActive,
          methods: savedPlanMethods(billing),
          bankTransfer: billing.bankTransfer ?? '',
          check: billing.checkedAt
               ? {
                      ok: !!billing.checkOk,
                      at: billing.checkedAt,
                      message: billing.checkMessage ?? '',
                 }
               : null,
     }
     return (
          <TranslationsProvider namespaces={['subscriptions']}>
               <GatewayForm
                    view={view}
                    domain={new URL(origin).host}
                    callbackUrl={new URL(PLAN_ABA_CALLBACK_PATH, origin).toString()}
                    fake={abaFakeMode()}
               />
          </TranslationsProvider>
     )
}
