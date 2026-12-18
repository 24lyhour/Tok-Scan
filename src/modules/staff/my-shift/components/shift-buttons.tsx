'use client'

import { Coffee, LogIn, LogOut, Play } from 'lucide-react'
import { useTransition } from 'react'
import { Button } from 'react-aria-components'

import Link from 'next/link'

import { useTranslations } from '@/i18n/client'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { TokScanConfirmModal } from '@/shared/components/tok-scan-modal'
import { toast } from '@/shared/components/toast'
import { interpolate } from '@/shared/i18n/format'

import type { StaffResult } from '../../types'
import { breakAction, clockInAction, closeMyShiftAction } from '../actions'
import { ClockInWithDrawer, type DrawerStart } from './clock-in-drawer'

const big =
     'inline-flex h-12 min-w-40 cursor-pointer items-center justify-center gap-2 rounded-xl px-5 text-base font-semibold outline-none data-focus-visible:ring-3 data-focus-visible:ring-brand-300 focus-visible:ring-3 focus-visible:ring-brand-300 disabled:opacity-60'
const primary = `${big} bg-brand-700 text-white hover:bg-brand-800`
const secondary = `${big} border border-line bg-white text-ink hover:bg-paper`

/** My shift's buttons: Clock in · Start / End break · Clock out (Close my shift, confirmed) */
export function ShiftButtons({
     state,
     manual,
     drawerOpen = false,
     drawerStart = null,
     unpaidBills = 0,
}: {
     state: 'off' | 'on' | 'break'
     /** Clock in by hand: "Clock out"; Auto: "Close my shift" */
     manual: boolean
     /** Their cash drawer is still open: counted and closed first (decided 2026-12-15) */
     drawerOpen?: boolean
     /** Clock in opens their drawer too: what the last shift left; null: no drawer step */
     drawerStart?: DrawerStart | null
     /** Bills not paid yet at the branch: a warning at Clock out (they may still go) */
     unpaidBills?: number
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
          if (drawerStart) return <ClockInWithDrawer start={drawerStart} className={primary} />
          return (
               <button
                    type="button"
                    data-clock-in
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
                    description={drawerOpen ? copy.closeDrawerFirst : copy.closeBody}
                    body={
                         unpaidBills > 0 ? (
                              <p
                                   data-testid="unpaid-bills"
                                   className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-warning/15 px-3 py-2 text-sm text-ink"
                              >
                                   <span>
                                        {interpolate(copy.unpaidBills, {
                                             count: String(unpaidBills),
                                        })}
                                   </span>
                                   <Link
                                        href={APP_ROUTES.pos}
                                        className="font-semibold text-brand-700 underline"
                                   >
                                        {copy.goPos}
                                   </Link>
                              </p>
                         ) : undefined
                    }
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
                              {drawerOpen ? (
                                   <Link
                                        href={APP_ROUTES.cashDrawer}
                                        data-testid="count-drawer"
                                        className="inline-flex h-11 items-center rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white hover:bg-brand-800"
                                   >
                                        {copy.countDrawer}
                                   </Link>
                              ) : (
                                   <button
                                        type="button"
                                        disabled={pending}
                                        onClick={() => run(closeMyShiftAction, copy.closed, close)}
                                        className="h-11 rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-60"
                                   >
                                        {closeLabel}
                                   </button>
                              )}
                         </>
                    )}
               />
          </div>
     )
}
