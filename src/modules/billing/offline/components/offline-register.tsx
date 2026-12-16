'use client'

import { ArrowRight, CircleCheck, CloudOff, Printer, Wifi } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'

import { I18nProvider, useTranslations } from '@/i18n/client'
import type { Messages } from '@/i18n/messages'
import { OrderPad, type PadTicket } from '@/modules/ordering/client'
import { ModalBody, TokScanModal } from '@/shared/components/tok-scan-modal'
import { toast } from '@/shared/components/toast'
import { Note } from '@/shared/components/ui/note'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formatDay, formatMoney, formatTime, interpolate, plural } from '@/shared/i18n/format'
import { defaultLocale, type Locale, LOCALE_COOKIE, localeCodes } from '@/shared/i18n/locales'
import { clockAtRestaurant } from '@/shared/lib/time'
import { cn } from '@/shared/lib/utils'

import { PaymentPanel } from '../../desk/components/payment-panel'
import { cashPair } from '../../drawer/components/drawer-ui'
import { cashChange, splitChange } from '../../logic/bill'
import {
     OFFLINE_QUEUE_MAX,
     type OfflineSale,
     type OfflineSnapshot,
     offlineLines,
     offlineTotals,
     snapshotProblem,
} from '../../logic/offline-sale'
import type { PayResult } from '../../server/pay'
import type { TakePaymentInput } from '../../validation/billing.schema'
import { addSale, nextReceiptNumber, readSales, readSnapshot, useOfflineSales } from '../store'
import { OfflinePrint } from './offline-print'

type RegisterMessages = Pick<Messages, 'common' | 'billing' | 'ordering'>

const noChange = () => () => {}

function subscribeOnline(onChange: () => void) {
     window.addEventListener('online', onChange)
     window.addEventListener('offline', onChange)
     return () => {
          window.removeEventListener('online', onChange)
          window.removeEventListener('offline', onChange)
     }
}

/** The language picked on this device (the app's cookie), else the one the POS last used */
function deviceLocale(snapshot: OfflineSnapshot | null): Locale {
     const saved = document.cookie.match(new RegExp(`(?:^|; )${LOCALE_COOKIE}=([^;]*)`))?.[1]
     const fromCookie = localeCodes.find((code) => code === saved)
     return fromCookie ?? snapshot?.locale ?? defaultLocale
}

/**
 * /pos-offline — the POS with no internet (decided 2026-12-16): new sales, paid in cash. The
 * service worker opens it when the POS can't load; it works from what the POS saved on this
 * device (menu, taxes, Riel rate, drawer) — nothing comes from the server. Each sale prints its
 * kitchen ticket (branches with the Kitchen Display) and receipt, and waits on the device; the
 * POS sends them once the internet is back. Every language ships with the page (it can't ask).
 */
export function OfflineRegister({ messages }: { messages: Record<Locale, RegisterMessages> }) {
     // Device storage exists only in the browser: nothing until the page runs there
     const browser = useSyncExternalStore(
          noChange,
          () => true,
          () => false,
     )
     const state = useMemo(() => {
          if (!browser) return null
          const snapshot = readSnapshot()
          return { snapshot, locale: deviceLocale(snapshot) }
     }, [browser])
     const locale = state?.locale ?? defaultLocale
     return (
          <I18nProvider locale={locale} messages={messages[locale]}>
               {state ? <Register snapshot={state.snapshot} /> : null}
          </I18nProvider>
     )
}

function Register({ snapshot }: { snapshot: OfflineSnapshot | null }) {
     const { m, locale } = useTranslations('billing')
     const copy = m.offline
     const online = useSyncExternalStore(
          subscribeOnline,
          () => navigator.onLine,
          () => false,
     )
     const waiting = useOfflineSales()
     // Checked when the page opens (a menu saved 7 days ago is too old)
     const [problem] = useState(() => snapshotProblem(snapshot, Date.now()))
     const [type, setType] = useState<OfflineSale['type']>(
          snapshot && !snapshot.tablesOn ? 'dine_in' : 'takeaway',
     )
     // The ticket being charged, and the promise the order pad waits on (true = paid)
     const [charging, setCharging] = useState<{ ticket: PadTicket; sale: Draft } | null>(null)
     const settle = useRef<((paid: boolean) => void) | null>(null)
     const [paid, setPaid] = useState<OfflineSale | null>(null)

     const typeName = type === 'dine_in' ? m.pos.saleType.dining : m.pos.saleType.takeaway

     const onSend = useCallback(
          (ticket: PadTicket) => {
               if (!snapshot) return Promise.resolve(false)
               if (readSales().length >= OFFLINE_QUEUE_MAX) {
                    toast.error(copy.full)
                    return Promise.resolve(false)
               }
               const lines = offlineLines(ticket.lines, snapshot.categories)
               if (!lines.length) return Promise.resolve(false)
               const taxes = snapshot.taxes[type]
               return new Promise<boolean>((resolve) => {
                    settle.current = resolve
                    setCharging({
                         ticket,
                         sale: { lines, taxes, totals: offlineTotals(lines, taxes) },
                    })
               })
          },
          [copy.full, snapshot, type],
     )

     const close = (done: boolean) => {
          settle.current?.(done)
          settle.current = null
          setCharging(null)
     }

     // "Confirm cash": the change, then the sale is kept on this device (nothing goes online)
     const submit = async (input: TakePaymentInput): Promise<PayResult> => {
          if (!snapshot || !charging || input.method !== 'cash')
               return { ok: false, error: 'generic' }
          const { sale: draft, ticket } = charging
          const received = { usd: input.received, khr: input.receivedKhr ?? 0 }
          const owed = cashChange(draft.totals.total, received, snapshot.rate)
          if (owed === null) return { ok: false, error: 'notEnough' }
          const change = splitChange(owed, snapshot.rate, input.changeIn ?? 'usd')
          const sale: OfflineSale = {
               id: crypto.randomUUID(),
               receipt: nextReceiptNumber(),
               organizationId: snapshot.organization.id,
               outletId: snapshot.outlet.id,
               at: new Date().toISOString(),
               type,
               guestTag: ticket.guestTag,
               note: ticket.note,
               lines: draft.lines,
               taxes: draft.taxes,
               totals: draft.totals,
               rate: snapshot.rate,
               by: snapshot.cashier,
               cash: {
                    received: received.usd,
                    receivedKhr: received.khr,
                    changeIn: input.changeIn ?? 'usd',
                    change,
               },
          }
          if (!addSale(sale)) {
               toast.error(copy.full)
               return { ok: false, error: 'generic' }
          }
          setPaid(sale)
          return { ok: true, invoice: sale.receipt, change }
     }

     // Paid: the kitchen ticket and the receipt print at once (a moment for the print area)
     useEffect(() => {
          if (!paid) return
          const timer = window.setTimeout(() => window.print(), 300)
          return () => window.clearTimeout(timer)
     }, [paid])

     const savedAt = snapshot ? new Date(snapshot.savedAt) : null

     return (
          <div className="min-h-dvh bg-paper px-4 py-4 sm:px-6 print:hidden">
               <header className="mb-4 flex flex-wrap items-center gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-ink text-paper">
                         <CloudOff aria-hidden className="size-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                         <h1 className="text-lg font-bold tracking-tight text-ink">{copy.title}</h1>
                         <p className="text-sm text-ink-2">
                              {[
                                   snapshot?.outlet.name,
                                   copy.subtitle,
                                   savedAt &&
                                        interpolate(copy.savedAt, {
                                             time: `${formatDay(savedAt.getTime(), locale)} ${formatTime(clockAtRestaurant(savedAt).time, locale)}`,
                                        }),
                              ]
                                   .filter(Boolean)
                                   .join(' · ')}
                         </p>
                    </div>
                    {waiting.length > 0 && (
                         <span
                              data-testid="offline-waiting"
                              className="rounded-full bg-saffron-50 px-3 py-1 text-sm font-semibold text-ink"
                         >
                              {plural(locale, waiting.length, copy.waiting)}
                         </span>
                    )}
               </header>

               {online && (
                    <div
                         role="status"
                         className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-success/40 bg-white px-4 py-3 text-sm text-ink"
                    >
                         <Wifi aria-hidden className="size-4 shrink-0 text-success" />
                         <span className="min-w-0 flex-1">{copy.backOnline}</span>
                         <a
                              href={APP_ROUTES.pos}
                              className="inline-flex h-9 items-center gap-1 rounded-xl bg-brand-700 px-3 font-semibold text-white hover:bg-brand-800"
                         >
                              {copy.openPos}
                              <ArrowRight aria-hidden className="size-4" />
                         </a>
                    </div>
               )}

               {problem || !snapshot ? (
                    <Note className="max-w-xl">{copy.notReady[problem ?? 'none']}</Note>
               ) : (
                    <>
                         <div
                              role="group"
                              aria-label={m.pos.saleType.label}
                              className="mb-3 inline-flex rounded-xl border border-line bg-white p-1"
                         >
                              {(['takeaway', 'dine_in'] as const).map((t) => (
                                   <button
                                        key={t}
                                        type="button"
                                        aria-pressed={type === t}
                                        onClick={() => setType(t)}
                                        className={cn(
                                             'h-9 rounded-lg px-4 text-sm font-semibold',
                                             type === t
                                                  ? 'bg-brand-700 text-white'
                                                  : 'text-ink hover:bg-paper',
                                        )}
                                   >
                                        {t === 'dine_in'
                                             ? m.pos.saleType.dining
                                             : m.pos.saleType.takeaway}
                                   </button>
                              ))}
                         </div>
                         <OrderPad
                              pad={{
                                   tableId: null,
                                   categories: snapshot.categories,
                                   kitchen: snapshot.kitchen,
                                   taxes: snapshot.taxes[type],
                              }}
                              cartKey="offline"
                              sentTo={typeName}
                              ticketLabel={interpolate(copy.payTitle, { name: typeName })}
                              charge
                              orderType={type}
                              askGuestTag
                              doneHref=""
                              onSend={onSend}
                         />
                    </>
               )}

               {snapshot && charging && (
                    <TokScanModal
                         title={interpolate(copy.payTitle, { name: typeName })}
                         placement="center"
                         size="md"
                         isOpen
                         onOpenChange={(open) => {
                              if (!open) close(false)
                         }}
                    >
                         <ModalBody className="space-y-3 pb-5">
                              <PaymentPanel
                                   sessionId={0}
                                   total={charging.sale.totals.total}
                                   rate={snapshot.rate}
                                   drawerOpen
                                   rielInDrawer={snapshot.rielInDrawer}
                                   methods={['cash']}
                                   submit={submit}
                                   onPaid={() => close(true)}
                              />
                         </ModalBody>
                    </TokScanModal>
               )}

               {snapshot && paid && (
                    <>
                         <PaidOffline sale={paid} onNext={() => setPaid(null)} />
                         {createPortal(
                              <div data-print-root>
                                   {/* Only this prints: the screen behind is hidden on paper */}
                                   <style>
                                        {
                                             '@media print { body > :not([data-print-root]) { display: none !important; } }'
                                        }
                                   </style>
                                   <OfflinePrint sale={paid} snapshot={snapshot} />
                              </div>,
                              document.body,
                         )}
                    </>
               )}
          </div>
     )
}

/** The sale being charged: its lines from the saved menu, taxes and totals */
type Draft = Pick<OfflineSale, 'lines' | 'taxes' | 'totals'>

/** Paid offline: the total, the change to give back, Print again, Next sale */
function PaidOffline({ sale, onNext }: { sale: OfflineSale; onNext: () => void }) {
     const { m } = useTranslations('billing')
     const copy = m.offline
     const { change } = sale.cash
     return (
          <TokScanModal
               title={copy.paidTitle}
               placement="center"
               size="sm"
               isOpen
               onOpenChange={(open) => {
                    if (!open) onNext()
               }}
          >
               <ModalBody className="space-y-4 pb-5 text-center">
                    <CircleCheck aria-hidden className="mx-auto size-12 text-success" />
                    <p>
                         <span className="tabular block text-3xl font-bold text-ink">
                              {formatMoney(sale.totals.total, 'USD', { cents: true })}
                         </span>
                         <span className="text-sm text-ink-2">{m.methods.cash}</span>
                    </p>
                    {(change.usd > 0 || change.khr > 0) && (
                         <p className="rounded-2xl bg-saffron-50 px-4 py-3 text-base font-semibold text-ink">
                              {interpolate(m.desk.giveBack, {
                                   amount: cashPair(change.usd, change.khr),
                              })}
                         </p>
                    )}
                    <p className="text-sm text-ink-2">
                         {interpolate(copy.paidBody, { receipt: sale.receipt })}
                    </p>
                    <div className="grid gap-2 sm:grid-cols-2">
                         <button
                              type="button"
                              onClick={() => window.print()}
                              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-line px-4 text-sm font-semibold text-ink hover:bg-paper"
                         >
                              <Printer aria-hidden className="size-4" />
                              {copy.printAgain}
                         </button>
                         <button
                              type="button"
                              autoFocus
                              onClick={onNext}
                              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800"
                         >
                              {copy.nextSale}
                              <ArrowRight aria-hidden className="size-4" />
                         </button>
                    </div>
               </ModalBody>
          </TokScanModal>
     )
}
