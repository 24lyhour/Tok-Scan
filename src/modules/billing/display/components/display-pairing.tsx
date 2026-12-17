'use client'

import { Copy, Monitor, MonitorSmartphone, Tablet } from 'lucide-react'
import { useState } from 'react'

import { useTranslations } from '@/i18n/client'
import { QrCode } from '@/modules/tables/rules'
import { toast } from '@/shared/components/toast'
import { ModalBody, TokScanModal } from '@/shared/components/tok-scan-modal'
import { interpolate } from '@/shared/i18n/format'
import { useTillCode } from '@/shared/lib/use-customer-feed'

import { customerDisplayPath, openCustomerDisplay } from '../open-display'

/**
 * The POS's "Customer display" (decided 2026-12-08): where this till's customer display is —
 * the second screen of this computer (opens there), or a tablet facing the customer (scan the
 * code with it, signed in as the owner or a cashier; or open the link). Each till has its code.
 */
export function CustomerDisplayButton({
     className,
     labelClassName,
}: {
     className: string
     /** The name beside the icon (the POS shows icons alone when short of room) */
     labelClassName?: string
}) {
     const { m } = useTranslations('billing')
     const copy = m.displayPair
     const [open, setOpen] = useState(false)
     const till = useTillCode()
     const url = till ? `${window.location.origin}${customerDisplayPath(till)}` : ''

     return (
          <>
               <button
                    type="button"
                    onClick={() => setOpen(true)}
                    title={m.pos.customerDisplay}
                    className={className}
               >
                    <MonitorSmartphone aria-hidden className="size-4" />
                    <span className={labelClassName}>{m.pos.customerDisplay}</span>
               </button>
               <TokScanModal
                    title={m.pos.customerDisplay}
                    description={till ? interpolate(copy.till, { code: till }) : undefined}
                    size="md"
                    isOpen={open}
                    onOpenChange={setOpen}
               >
                    <ModalBody className="space-y-4 pb-5">
                         <button
                              type="button"
                              disabled={!till}
                              onClick={() => {
                                   if (till) void openCustomerDisplay(till)
                                   setOpen(false)
                              }}
                              className="flex w-full items-center gap-4 rounded-2xl border border-line bg-white p-4 text-left hover:border-brand-700 hover:bg-brand-50"
                         >
                              <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                                   <Monitor aria-hidden className="size-6" />
                              </span>
                              <span>
                                   <span className="block font-semibold text-ink">{copy.here}</span>
                                   <span className="block text-sm text-ink-2">{copy.hereHint}</span>
                              </span>
                         </button>

                         <section
                              aria-labelledby="display-tablet"
                              className="rounded-2xl border border-line bg-white p-4"
                         >
                              <div className="flex items-center gap-4">
                                   <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                                        <Tablet aria-hidden className="size-6" />
                                   </span>
                                   <span>
                                        <h3 id="display-tablet" className="font-semibold text-ink">
                                             {copy.tablet}
                                        </h3>
                                        <p className="text-sm text-ink-2">{copy.tabletHint}</p>
                                   </span>
                              </div>
                              {url && (
                                   <div className="mt-4 flex flex-col items-center gap-3">
                                        <QrCode
                                             value={url}
                                             label={copy.tablet}
                                             className="w-44 rounded-xl border border-line p-2"
                                        />
                                        <p className="tabular text-2xl font-bold tracking-widest text-ink">
                                             {till}
                                        </p>
                                        <div className="flex w-full items-center gap-2 rounded-xl bg-paper px-3 py-2">
                                             <span className="min-w-0 flex-1 truncate text-sm text-ink-2 select-all">
                                                  {url}
                                             </span>
                                             <button
                                                  type="button"
                                                  onClick={() =>
                                                       void navigator.clipboard
                                                            .writeText(url)
                                                            .then(() => toast.success(copy.copied))
                                                  }
                                                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-semibold text-brand-700 hover:bg-white"
                                             >
                                                  <Copy aria-hidden className="size-4" />
                                                  {copy.copy}
                                             </button>
                                        </div>
                                   </div>
                              )}
                         </section>
                    </ModalBody>
               </TokScanModal>
          </>
     )
}
