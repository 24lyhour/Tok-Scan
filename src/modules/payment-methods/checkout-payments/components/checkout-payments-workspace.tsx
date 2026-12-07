'use client'

import { Plus, Trash2 } from 'lucide-react'
import { useState, useTransition } from 'react'
import { Button } from 'react-aria-components'

import { useTranslations } from '@/i18n/client'
import { TokScanConfirmModal } from '@/shared/components/tok-scan-modal'
import { toast } from '@/shared/components/toast'
import { interpolate } from '@/shared/i18n/format'

import type { CheckoutPaymentRow } from '../../types/checkout-payment'
import { deleteCheckoutPayment } from '../checkout-payment/actions'
import { CheckoutPaymentFormModal } from '../checkout-payment/form'

/** The /checkout-payments page: the list, "Add" (drawer) and delete (confirm). Owner / admin edit. */
export function CheckoutPaymentsWorkspace({
     rows,
     canEdit,
}: {
     rows: CheckoutPaymentRow[]
     canEdit: boolean
}) {
     const { m } = useTranslations('paymentMethodsCheckoutPayments')
     const common = useTranslations('common').m
     const [adding, setAdding] = useState(false)
     const [pending, startTransition] = useTransition()

     return (
          <div className="space-y-4">
               <div className="flex flex-wrap items-center gap-3">
                    <p className="min-w-0 flex-1 text-sm text-ink-2">{m.intro}</p>
                    {canEdit && (
                         <button
                              type="button"
                              onClick={() => setAdding(true)}
                              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800"
                         >
                              <Plus aria-hidden className="size-4" />
                              {m.list.add}
                         </button>
                    )}
               </div>

               {rows.length === 0 ? (
                    <p className="rounded-2xl border border-dashed border-line bg-white p-8 text-center text-sm text-ink-2">
                         {m.list.empty}
                    </p>
               ) : (
                    <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
                         {rows.map((row) => (
                              <li key={row.id} className="flex items-center gap-3 px-4 py-3">
                                   <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">
                                        {row.name}
                                   </span>
                                   <span className="rounded-full bg-paper px-2 py-0.5 text-xs font-semibold text-ink-2">
                                        {m.list.status[row.status ?? 'active']}
                                   </span>
                                   {canEdit && (
                                        <TokScanConfirmModal
                                             title={interpolate(m.list.deleteTitle, {
                                                  name: row.name,
                                             })}
                                             description={m.list.deleteBody}
                                             trigger={
                                                  <Button
                                                       aria-label={[m.list.delete, row.name].join(
                                                            ' · ',
                                                       )}
                                                       className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-ink-3 outline-none hover:bg-paper hover:text-error data-focus-visible:ring-3 data-focus-visible:ring-brand-300"
                                                  >
                                                       <Trash2 aria-hidden className="size-4" />
                                                  </Button>
                                             }
                                             actions={(close) => (
                                                  <>
                                                       <button
                                                            type="button"
                                                            onClick={close}
                                                            className="h-11 rounded-xl border border-line px-5 text-sm font-semibold text-ink hover:bg-paper"
                                                       >
                                                            {common.actions.cancel}
                                                       </button>
                                                       <button
                                                            type="button"
                                                            disabled={pending}
                                                            onClick={() =>
                                                                 startTransition(async () => {
                                                                      const result =
                                                                           await deleteCheckoutPayment(
                                                                                row.id,
                                                                           )
                                                                      if (result.ok)
                                                                           toast.success(
                                                                                common.toast
                                                                                     .deleted,
                                                                           )
                                                                      else
                                                                           toast.error(
                                                                                m.errors[
                                                                                     result.error
                                                                                ],
                                                                           )
                                                                      close()
                                                                 })
                                                            }
                                                            className="h-11 rounded-xl bg-error px-5 text-sm font-semibold text-white hover:bg-error/90 disabled:opacity-60"
                                                       >
                                                            {m.list.delete}
                                                       </button>
                                                  </>
                                             )}
                                        />
                                   )}
                              </li>
                         ))}
                    </ul>
               )}

               <CheckoutPaymentFormModal isOpen={adding} onOpenChange={setAdding} />
          </div>
     )
}
