'use client'

import { MonitorSmartphone } from 'lucide-react'
import { useTransition } from 'react'
import { Button } from 'react-aria-components'

import { useTranslations } from '@/i18n/client'
import { TokScanConfirmModal } from '@/shared/components/tok-scan-modal'
import { toast } from '@/shared/components/toast'
import { interpolate } from '@/shared/i18n/format'

import { signOutStaffDevices, startStaffMode } from '../../sign-in/actions'

const primary =
     'inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white outline-none hover:bg-brand-800 data-focus-visible:ring-3 data-focus-visible:ring-brand-300 disabled:opacity-60'
const secondary =
     'inline-flex h-10 cursor-pointer items-center rounded-xl border border-line px-4 text-sm font-semibold text-ink outline-none hover:bg-paper data-focus-visible:ring-3 data-focus-visible:ring-brand-300 disabled:opacity-60'

/** Staff mode on a device: start it here (the owner is signed out), or sign out every device */
export function DeviceCard({ branch }: { branch: string }) {
     const { m } = useTranslations('staff')
     const common = useTranslations('common').m
     const copy = m.device
     const [pending, startTransition] = useTransition()

     const cancel = (close: () => void) => (
          <button type="button" onClick={close} className={secondary}>
               {common.actions.cancel}
          </button>
     )

     return (
          <section
               aria-labelledby="staff-device"
               className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4"
          >
               <div className="flex items-start gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                         <MonitorSmartphone aria-hidden className="size-5" />
                    </span>
                    <div className="min-w-0">
                         <h2 id="staff-device" className="font-semibold text-ink">
                              {copy.title}
                         </h2>
                         <p className="text-sm text-ink-3">{copy.body}</p>
                    </div>
               </div>
               <div className="flex flex-wrap gap-2">
                    <TokScanConfirmModal
                         title={copy.startTitle}
                         description={interpolate(copy.startBody, { branch })}
                         trigger={<Button className={primary}>{copy.start}</Button>}
                         actions={(close) => (
                              <>
                                   {cancel(close)}
                                   <button
                                        type="button"
                                        disabled={pending}
                                        onClick={() =>
                                             startTransition(async () => {
                                                  await startStaffMode()
                                             })
                                        }
                                        className={primary}
                                   >
                                        {copy.start}
                                   </button>
                              </>
                         )}
                    />
                    <TokScanConfirmModal
                         title={interpolate(copy.signOutAllTitle, { branch })}
                         description={copy.signOutAllBody}
                         trigger={<Button className={secondary}>{copy.signOutAll}</Button>}
                         actions={(close) => (
                              <>
                                   {cancel(close)}
                                   <button
                                        type="button"
                                        disabled={pending}
                                        onClick={() =>
                                             startTransition(async () => {
                                                  const result = await signOutStaffDevices()
                                                  if (result.ok) toast.success(copy.signedOutAll)
                                                  else toast.error(m.errors.generic)
                                                  close()
                                             })
                                        }
                                        className="inline-flex h-10 items-center rounded-xl bg-error px-4 text-sm font-semibold text-white hover:bg-error/90 disabled:opacity-60"
                                   >
                                        {copy.signOutAll}
                                   </button>
                              </>
                         )}
                    />
               </div>
          </section>
     )
}
