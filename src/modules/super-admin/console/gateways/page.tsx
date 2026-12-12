import { TokscanGatewaySettings } from '@/modules/subscriptions'

import { getConsoleContext } from '../server/context'

/**
 * /console/gateways — Payment gateways (guide p.27, Revenue): tok-scan's OWN ABA account, where
 * restaurants pay their plan, and the bank-transfer details owners see. The settings themselves
 * belong to the subscriptions module (it charges the plans); the console only hosts them.
 */
export async function GatewaysPage() {
     await getConsoleContext()
     return (
          <div className="mx-auto max-w-3xl">
               <TokscanGatewaySettings />
          </div>
     )
}
