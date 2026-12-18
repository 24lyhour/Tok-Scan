'use client'

import { LogIn } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'

import { useTranslations } from '@/i18n/client'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { ModalFooter, TokScanModal } from '@/shared/components/tok-scan-modal'

/** The page's Clock in, once the popup has closed (a cashier's opens the drawer step) */
const CLOSE_MS = 250

const clockInClass =
     'inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white hover:bg-brand-800'

/**
 * "You haven't clocked in yet": Clock in or Later (till the page reloads). On My shift, Clock in
 * taps the page's own Clock in button; elsewhere it opens My shift.
 */
export function ClockInPopup() {
     const { m } = useTranslations('staff')
     const copy = m.myShift
     const pathname = usePathname()
     const [open, setOpen] = useState(true)
     const onMyShift = pathname === APP_ROUTES.myShift
     return (
          <TokScanModal
               title={copy.reminderTitle}
               description={copy.reminderBody}
               size="sm"
               isOpen={open}
               onOpenChange={setOpen}
          >
               {(close) => (
                    <ModalFooter bordered={false}>
                         <button
                              type="button"
                              onClick={close}
                              className="h-11 rounded-xl border border-line px-5 text-sm font-semibold text-ink hover:bg-paper"
                         >
                              {copy.reminderLater}
                         </button>
                         {onMyShift ? (
                              <button
                                   type="button"
                                   onClick={() => {
                                        close()
                                        window.setTimeout(() => {
                                             document
                                                  .querySelector<HTMLElement>('[data-clock-in]')
                                                  ?.click()
                                        }, CLOSE_MS)
                                   }}
                                   className={clockInClass}
                              >
                                   <LogIn aria-hidden className="size-4" />
                                   {copy.clockIn}
                              </button>
                         ) : (
                              <Link
                                   href={APP_ROUTES.myShift}
                                   onClick={close}
                                   className={clockInClass}
                              >
                                   <LogIn aria-hidden className="size-4" />
                                   {copy.clockIn}
                              </Link>
                         )}
                    </ModalFooter>
               )}
          </TokScanModal>
     )
}
