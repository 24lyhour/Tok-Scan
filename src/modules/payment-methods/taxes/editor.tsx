'use client'

import { Pencil } from 'lucide-react'
import { useState, useTransition } from 'react'

import { useTranslations } from '@/i18n/client'
import { Field, inputClass, Toggle } from '@/shared/components/form'
import { TokScanFormModal } from '@/shared/components/tok-scan-modal'
import { toast } from '@/shared/components/toast'
import { formatMoney, interpolate } from '@/shared/i18n/format'
import { formValues } from '@/shared/lib/validation'

import { validate } from '../validation/errors'
import {
     TAX_KINDS,
     TAX_PERCENT_FIELDS,
     type TaxKind,
     taxPercentSchema,
} from '../validation/taxes.schema'
import { saveTaxPercent, setTaxEnabled } from './actions'

export type BranchTaxes = Record<TaxKind, { enabled: boolean; percent: number }>

const pct = (n: number) => `${n.toLocaleString('en-US', { maximumFractionDigits: 2 })}%`

/**
 * Taxes & charges of this branch (decided 2026-12-11): VAT and the service charge, each switched
 * on / off the moment it's flipped, and its % changed in a window. Below, a live example bill of
 * $10.00 with what's on. New orders use it; orders already placed keep their amounts.
 */
export function TaxesEditor({ taxes, canEdit }: { taxes: BranchTaxes; canEdit: boolean }) {
     const { m } = useTranslations('paymentMethods')
     const copy = m.taxes
     const [state, setState] = useState(taxes)
     // Saved values changed (after a save, or elsewhere): follow them, without closing an open window
     const [saved, setSaved] = useState(JSON.stringify(taxes))
     if (saved !== JSON.stringify(taxes)) {
          setSaved(JSON.stringify(taxes))
          setState(taxes)
     }
     const [editing, setEditing] = useState<TaxKind | null>(null)
     const [pending, startTransition] = useTransition()

     const flip = (kind: TaxKind, enabled: boolean) => {
          setState((s) => ({ ...s, [kind]: { ...s[kind], enabled } }))
          startTransition(async () => {
               const result = await setTaxEnabled({ kind, enabled })
               if (!result.ok) {
                    setState((s) => ({ ...s, [kind]: { ...s[kind], enabled: !enabled } }))
                    return void toast.error(m.errors[result.error])
               }
               toast.success(
                    interpolate(enabled ? copy.turnedOn : copy.turnedOff, {
                         name: copy.names[kind],
                    }),
               )
          })
     }

     // $10.00 dine-in: service on the subtotal, VAT on subtotal + service
     const service = state.service.enabled ? (10 * state.service.percent) / 100 : 0
     const vat = state.vat.enabled ? ((10 + service) * state.vat.percent) / 100 : 0
     const round = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100

     return (
          <div className="space-y-3">
               <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
                    {TAX_KINDS.map((kind) => {
                         const tax = state[kind]
                         return (
                              <li
                                   key={kind}
                                   data-testid={`tax-${kind}`}
                                   className="flex flex-wrap items-center gap-3 p-4"
                              >
                                   <div className="min-w-0 flex-1">
                                        <p className="font-semibold text-ink">
                                             {copy.names[kind]}{' '}
                                             <span
                                                  className={
                                                       tax.enabled
                                                            ? 'tabular text-brand-700'
                                                            : 'tabular text-ink-3 line-through'
                                                  }
                                             >
                                                  {pct(tax.percent)}
                                             </span>
                                        </p>
                                        <p className="text-xs text-ink-3">
                                             {tax.enabled ? copy.hints[kind] : copy.off}
                                        </p>
                                   </div>
                                   {canEdit && (
                                        <button
                                             type="button"
                                             onClick={() => setEditing(kind)}
                                             aria-label={[copy.edit, copy.names[kind]].join(' · ')}
                                             className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-sm font-semibold text-ink hover:bg-paper"
                                        >
                                             <Pencil aria-hidden className="size-4" />
                                             {copy.edit}
                                        </button>
                                   )}
                                   <Toggle
                                        name={`${kind}Enabled`}
                                        checked={tax.enabled}
                                        disabled={!canEdit || pending}
                                        onChange={(next) => flip(kind, next)}
                                        label={copy.names[kind]}
                                   />
                              </li>
                         )
                    })}
               </ul>
               <p className="tabular text-sm text-ink-2" data-testid="tax-example">
                    {interpolate(copy.example, {
                         service: formatMoney(round(service), 'USD', { cents: true }),
                         vat: formatMoney(round(vat), 'USD', { cents: true }),
                         total: formatMoney(round(10 + service + vat), 'USD', { cents: true }),
                    })}
               </p>

               {editing && (
                    <TaxPercentModal
                         key={editing}
                         kind={editing}
                         percent={state[editing].percent}
                         onOpenChange={(open) => !open && setEditing(null)}
                    />
               )}
          </div>
     )
}

/** Change VAT's or the service charge's % */
function TaxPercentModal({
     kind,
     percent,
     onOpenChange,
}: {
     kind: TaxKind
     percent: number
     onOpenChange: (open: boolean) => void
}) {
     const { m } = useTranslations('paymentMethods')
     const copy = m.taxes

     return (
          <TokScanFormModal
               title={interpolate(copy.editTitle, { name: copy.names[kind] })}
               draftKey={`tax-${kind}`}
               isOpen
               onOpenChange={onOpenChange}
               action={saveTaxPercent}
               validate={(data) => validate(taxPercentSchema, formValues(data))}
               fields={TAX_PERCENT_FIELDS}
               submitLabel={copy.save}
               pendingLabel={copy.saving}
               errorText={(code) => m.errors[code]}
          >
               {(form) => (
                    <div className="space-y-3 pb-2">
                         <input type="hidden" name="kind" value={kind} />
                         <Field
                              id={form.id('percent')}
                              label={copy.percent}
                              hint={copy.percentHint}
                              error={form.error('percent')}
                              required
                         >
                              <div className="flex items-center gap-3">
                                   <input
                                        {...form.fieldProps('percent')}
                                        required
                                        autoFocus
                                        inputMode="decimal"
                                        autoComplete="off"
                                        defaultValue={String(percent)}
                                        onChange={() => form.clearError('percent')}
                                        className={`${inputClass} tabular max-w-32 text-lg font-semibold`}
                                   />
                                   <span className="text-sm font-semibold text-ink-2">%</span>
                              </div>
                         </Field>
                         <p className="text-xs text-ink-3">{copy.editNote}</p>
                    </div>
               )}
          </TokScanFormModal>
     )
}
