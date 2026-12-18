'use client'

import { ArrowRight, CircleCheck, Printer } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

import { useTranslations } from '@/i18n/client'
import { toast } from '@/shared/components/toast'
import { ModalBody, TokScanModal } from '@/shared/components/tok-scan-modal'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formatMoney, interpolate } from '@/shared/i18n/format'
import { devicePrints } from '@/shared/lib/print/device-printer'

import type { PaymentMethod } from '../../collections/payments/constants'
import { cashPair } from '../../drawer/components/drawer-ui'
import { openReceipt, printReceipt } from '../../receipt/components/print-controls'
import { posHref } from '../href'

/**
 * Just paid (decided 2026-12-04, guide p.14 "Receipt"): the total, how it was paid, the change to
 * give back, then **Print receipt** (the device's paper, a new tab that prints at once) or
 * **Next sale**.
 * Open while the address has `paid={invoice}`; closing it starts the next sale. With Settings → Printer
 * → auto print (`autoPrint`) on a device that prints, the receipt prints by itself once (not again
 * on a reload).
 */
export function PaidSheet({
     invoice,
     total,
     methods,
     change,
     autoPrint = false,
}: {
     invoice: string
     total: number
     /** How it was paid, in order (more than one: a split payment, "KHQR + Cash") */
     methods: PaymentMethod[]
     /** Cash given back, dollars and Riel */
     change: { usd: number; khr: number }
     /** Print the receipt by itself (Settings → Printer) */
     autoPrint?: boolean
}) {
     const { m } = useTranslations('billing')
     const copy = m.pos.paid
     const router = useRouter()
     const next = () => router.replace(posHref(), { scroll: false })
     const failed = m.printer.receiptFailed

     useEffect(() => {
          // Settings → auto print, and this device prints ("Print on this device")
          if (!autoPrint || !devicePrints()) return
          // Once per invoice on this device: a reload of the same page doesn't print it again
          const key = `tok-scan:printed:${invoice}`
          if (sessionStorage.getItem(key)) return
          sessionStorage.setItem(key, '1')
          // Fallback: it didn't print (no internet, signed out) → say so; Print receipt is right here
          printReceipt(APP_ROUTES.receipt(invoice), () => toast.error(failed))
     }, [autoPrint, invoice, failed])
     return (
          <TokScanModal
               title={interpolate(copy.title, { invoice })}
               placement="center"
               size="sm"
               isOpen
               onOpenChange={(open) => {
                    if (!open) next()
               }}
          >
               <ModalBody className="space-y-4 pb-5 text-center">
                    <CircleCheck aria-hidden className="mx-auto size-12 text-success" />
                    <p>
                         <span className="tabular block text-3xl font-bold text-ink">
                              {formatMoney(total, 'USD', { cents: true })}
                         </span>
                         {methods.length > 0 && (
                              <span className="text-sm text-ink-2">
                                   {methods.map((x) => m.methods[x]).join(' + ')}
                              </span>
                         )}
                    </p>
                    {(change.usd > 0 || change.khr > 0) && (
                         <p className="rounded-2xl bg-saffron-50 px-4 py-3 text-base font-semibold text-ink">
                              {interpolate(m.desk.giveBack, {
                                   amount: cashPair(change.usd, change.khr),
                              })}
                         </p>
                    )}
                    <div className="grid gap-2 sm:grid-cols-2">
                         <button
                              type="button"
                              onClick={() => openReceipt(APP_ROUTES.receipt(invoice))}
                              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-line px-4 text-sm font-semibold text-ink hover:bg-paper"
                         >
                              <Printer aria-hidden className="size-4" />
                              {copy.print}
                         </button>
                         <button
                              type="button"
                              autoFocus
                              onClick={next}
                              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800"
                         >
                              {copy.next}
                              <ArrowRight aria-hidden className="size-4" />
                         </button>
                    </div>
               </ModalBody>
          </TokScanModal>
     )
}
