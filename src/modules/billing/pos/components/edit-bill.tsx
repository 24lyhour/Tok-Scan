'use client'

import { Minus, Plus, RotateCcw, XCircle } from 'lucide-react'
import { useState } from 'react'
import { Button } from 'react-aria-components'

import { useTranslations } from '@/i18n/client'
import { Field, FormAlert, inputClass, SubmitButton, useActionForm } from '@/shared/components/form'
import { toast } from '@/shared/components/toast'
import { TokScanFormModal, type ModalForm } from '@/shared/components/tok-scan-modal'
import { Note } from '@/shared/components/ui/note'
import { formatMoney, interpolate } from '@/shared/i18n/format'
import { formValues } from '@/shared/lib/validation'
import { cn } from '@/shared/lib/utils'

import { PinField } from '../../desk/components/pin-field'
import { cancelBillAction, editBillAction } from '../../desk/adjust-actions'
import type { BillLine } from '../../logic/bill'
import { maxQuantity, partsKey, planLine } from '../../logic/edit-bill'
import {
     CHANGE_BILL_FIELDS,
     type ChangeBillField,
     changeBillSchema,
} from '../../validation/adjust.schema'
import { type BillingErrorCode, validate } from '../../validation/errors'

type Form = ModalForm<ChangeBillField, BillingErrorCode>

const money = (v: number) => formatMoney(v, 'USD', { cents: true })

const STEP =
     'flex size-8 cursor-pointer items-center justify-center rounded-lg border border-line bg-white text-ink hover:bg-paper disabled:cursor-not-allowed disabled:opacity-40'

/**
 * The dishes sent, on the POS ticket, before the charge (decision 2026-12-04): − qty + right on
 * each line (0 takes it off) — nothing changes until **Save**; **Undo** puts it back. Taking off
 * what the kitchen has started needs a reason and a manager's approval (decision #17): the reason
 * (and PIN) show only then. Render with `key={linesKey(lines)}`.
 */
export function SentLines({
     sessionId,
     lines,
     payFirst,
     staffMode,
}: {
     sessionId: number
     lines: BillLine[]
     /** A sale with no table, not paid yet: held from the kitchen (never "started") */
     payFirst: boolean
     staffMode: boolean
}) {
     const { m } = useTranslations('billing')
     const copy = m.desk
     const sent = lines.map((l) => l.quantity)
     const [quantities, setQuantities] = useState(sent)
     const set = (i: number, quantity: number) =>
          setQuantities((all) => all.map((q, j) => (j === i ? quantity : q)))
     const changed = lines.flatMap((line, i) =>
          quantities[i] !== line.quantity
               ? [{ key: partsKey(line.parts), quantity: quantities[i]! }]
               : [],
     )
     const started = lines.some(
          (line, i) => planLine(line.parts, quantities[i]!, payFirst)?.started,
     )
     const difference = lines.reduce(
          (sum, line, i) => sum + line.unitPrice * (quantities[i]! - line.quantity),
          0,
     )
     const action = useActionForm<ChangeBillField, BillingErrorCode>({
          action: editBillAction,
          validate: (data) => validate(changeBillSchema, formValues(data)),
          fields: CHANGE_BILL_FIELDS,
          // The page comes back with the new bill (a fresh editor)
          onSuccess: () => toast.success(copy.edited),
     })
     const form: Form = {
          ...action,
          error: (field) => {
               const code = action.errors[field]
               return code ? m.errors[code] : undefined
          },
     }
     const formError = !action.hasErrors && action.state.formError

     return (
          <form {...action.formProps} className="space-y-3">
               <input type="hidden" name="sessionId" value={sessionId} />
               <input type="hidden" name="lines" value={JSON.stringify(changed)} />
               <ul aria-label={copy.item} className="divide-y divide-line text-sm">
                    {lines.map((line, i) => {
                         const quantity = quantities[i]!
                         return (
                              <li
                                   key={partsKey(line.parts)}
                                   className={cn(
                                        'flex items-center gap-2 py-2',
                                        quantity === 0 && 'opacity-60',
                                   )}
                              >
                                   <span className="min-w-0 flex-1">
                                        <span
                                             className={cn(
                                                  'block text-ink',
                                                  quantity === 0 && 'line-through',
                                             )}
                                        >
                                             {line.name}
                                        </span>
                                        <span className="tabular block text-xs text-ink-2">
                                             {[...line.options, line.orders.join(' / ')]
                                                  .filter(Boolean)
                                                  .join(' · ')}
                                        </span>
                                   </span>
                                   <span className="flex shrink-0 items-center gap-1">
                                        <button
                                             type="button"
                                             aria-label={interpolate(copy.fewer, {
                                                  dish: line.name,
                                             })}
                                             disabled={quantity === 0 || action.pending}
                                             onClick={() => set(i, quantity - 1)}
                                             className={STEP}
                                        >
                                             <Minus aria-hidden className="size-3.5" />
                                        </button>
                                        <span
                                             aria-live="polite"
                                             className={cn(
                                                  'tabular w-6 text-center font-semibold',
                                                  quantity === line.quantity
                                                       ? 'text-ink'
                                                       : quantity < line.quantity
                                                         ? 'text-error'
                                                         : 'text-success',
                                             )}
                                        >
                                             {quantity}
                                        </span>
                                        <button
                                             type="button"
                                             aria-label={interpolate(copy.more, {
                                                  dish: line.name,
                                             })}
                                             disabled={
                                                  quantity >= maxQuantity(line.parts, payFirst) ||
                                                  action.pending
                                             }
                                             onClick={() => set(i, quantity + 1)}
                                             className={STEP}
                                        >
                                             <Plus aria-hidden className="size-3.5" />
                                        </button>
                                   </span>
                                   <span className="tabular w-16 shrink-0 text-right text-ink">
                                        {money(line.unitPrice * quantity)}
                                   </span>
                              </li>
                         )
                    })}
               </ul>
               {changed.length > 0 && (
                    <div className="space-y-3 rounded-2xl border border-saffron-500/40 bg-saffron-100/40 p-3">
                         <p className="tabular flex justify-between text-sm font-semibold">
                              <span className="text-ink-2">{copy.editChange}</span>
                              <span className={difference < 0 ? 'text-error' : 'text-success'}>
                                   {difference < 0 ? '−' : '+'}
                                   {money(Math.abs(difference))}
                              </span>
                         </p>
                         <FormAlert message={formError ? m.errors[formError] : undefined} />
                         {started && (
                              <>
                                   <Note>{copy.startedNote}</Note>
                                   <Reason form={form} required />
                                   {staffMode && <PinField form={form} />}
                              </>
                         )}
                         <div className="flex gap-2">
                              <button
                                   type="button"
                                   disabled={action.pending}
                                   onClick={() => setQuantities(sent)}
                                   className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink hover:bg-paper disabled:opacity-50"
                              >
                                   <RotateCcw aria-hidden className="size-4" />
                                   {copy.undo}
                              </button>
                              <div className="flex-1">
                                   <SubmitButton
                                        pending={action.pending}
                                        disabled={!action.ready}
                                        label={copy.editSave}
                                        pendingLabel={copy.saving}
                                        hint={false}
                                   />
                              </div>
                         </div>
                    </div>
               )}
          </form>
     )
}

/**
 * **Cancel** the whole bill, before the charge (decision 2026-12-04): every order is cancelled and
 * the bill closes (a table is free again). Asks first; started in the kitchen → a reason and a
 * manager's approval.
 */
export function CancelBill({
     sessionId,
     name,
     started,
     staffMode,
}: {
     sessionId: number
     /** "Table 07" */
     name: string
     /** Has the kitchen started on any of its orders? */
     started: boolean
     staffMode: boolean
}) {
     const { m } = useTranslations('billing')
     const copy = m.desk
     return (
          <TokScanFormModal
               title={interpolate(copy.cancelTitle, { name })}
               description={copy.cancelBody}
               placement="center"
               size="sm"
               trigger={
                    <Button className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-error/40 bg-white px-4 text-sm font-semibold text-error outline-none hover:bg-error/5 data-focus-visible:ring-3 data-focus-visible:ring-brand-300">
                         <XCircle aria-hidden className="size-4" />
                         {copy.cancelBill}
                    </Button>
               }
               action={cancelBillAction}
               validate={(data) => validate(changeBillSchema, formValues(data))}
               fields={CHANGE_BILL_FIELDS}
               submitLabel={copy.cancelConfirm}
               pendingLabel={copy.saving}
               successMessage={copy.billCancelled}
               errorText={(code) => m.errors[code]}
          >
               {(form) => (
                    <div className="space-y-4">
                         <input type="hidden" name="sessionId" value={sessionId} />
                         {started && <Note>{copy.cancelStartedNote}</Note>}
                         <Reason form={form} required={started} />
                         {started && staffMode && <PinField form={form} />}
                    </div>
               )}
          </TokScanFormModal>
     )
}

/** The reason: required (and a PIN follows) when a started dish goes, else optional */
function Reason({ form, required }: { form: Form; required: boolean }) {
     const copy = useTranslations('billing').m.desk
     return (
          <Field
               id={form.id('reason')}
               label={required ? copy.voidReason : copy.reasonOptional}
               error={form.error('reason')}
               required={required}
          >
               <input
                    {...form.fieldProps('reason')}
                    maxLength={120}
                    placeholder={copy.voidReasonPlaceholder}
                    required={required}
                    onChange={() => form.clearError('reason')}
                    className={inputClass}
               />
          </Field>
     )
}
