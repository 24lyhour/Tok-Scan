import { getTranslations } from '@/i18n/server'
import { Note } from '@/shared/components/ui/note'

/** An Inventory page opened by a role that may not see stock (Module 17 spec §5: cashier, waiter) */
export async function InventoryDenied() {
     const { m } = await getTranslations('inventory')
     return <Note className="mx-auto max-w-xl">{m.denied}</Note>
}
