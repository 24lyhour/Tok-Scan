'use client'

import { Coffee, LogIn, LogOut, Play } from 'lucide-react'
import { useTransition } from 'react'
import { Button } from 'react-aria-components'

import { useTranslations } from '@/i18n/client'
import { TokScanConfirmModal } from '@/shared/components/tok-scan-modal'
import { toast } from '@/shared/components/toast'

import type { StaffResult } from '../../types'
import { breakAction, clockInAction, closeMyShiftAction } from '../actions'

const big =
     'inline-flex h-12 min-w-40 cursor-pointer items-center justify-center gap-2 rounded-xl px-5 text-base font-semibold outline-none data-focus-visible:ring-3 data-focus-visible:ring-brand-300 focus-visible:ring-3 focus-visible:ring-brand-300 disabled:opacity-60'
const primary = `${big} bg-brand-700 text-white hover:bg-brand-800`
const secondary = `${big} border border-line bg-white text-ink hover:bg-paper`

/** My shift's buttons: Clock in · Start / End break · Clock out (Close my shift, confirmed) */
export function ShiftButtons({
     state,
     manual,
}: {
     state: 'off' | 'on' | 'break'
     /** Clock in by hand: "Clock out"; Auto: "Close my shift" */
     manual: boolean
}) {
     const { m } = useTranslations('staff')
     const common = useTranslations('common').m
     const copy = m.myShift
     const [pending, startTransition] = useTransition()

     const run = (action: () => Promise<StaffResult>, ok?: string, after?: () => void) =>
          startTransition(async () => {
               const result = await action()
               if (result.ok) {
                    if (ok) toast.success(ok)
               } else toast.error(m.errors[result.error])
               after?.()
          })

     if (state === 'off') {
          return (
               <button
                    type="button"
                    disabled={pending}
                    onClick={() => run(clockInAction)}
                    className={primary}
               >
                    <LogIn aria-hidden className="size-5" />
                    {copy.clockIn}
               </button>
          )
     }

     const closeLabel = manual ? copy.clockOut : copy.closeShift
     return (
          <div className="flex flex-wrap gap-2">
               {state === 'break' ? (
                    <button
                         type="button"
                         disabled={pending}
                         onClick={() => run(() => breakAction(false))}
                         className={primary}
                    >
                         <Play aria-hidden className="size-5" />
                         {copy.endBreak}
                    </button>
               ) : (
                    <button
                         type="button"
                         disabled={pending}
                         onClick={() => run(() => breakAction(true))}
                         className={secondary}
                    >
                         <Coffee aria-hidden className="size-5" />
                         {copy.startBreak}
                    </button>
               )}
               <TokScanConfirmModal
                    title={copy.closeTitle}
                    description={copy.closeBody}
                    trigger={
                         <Button className={secondary}>
                              <LogOut aria-hidden className="size-5" />
                              {closeLabel}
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
                                   onClick={() => run(closeMyShiftAction, copy.closed, close)}
                                   className="h-11 rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-60"
                              >
                                   {closeLabel}
                              </button>
                         </>
                    )}
               />
          </div>
     )
}
