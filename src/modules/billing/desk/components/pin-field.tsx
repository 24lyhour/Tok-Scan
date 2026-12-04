'use client'

import { ShieldCheck } from 'lucide-react'

import { useTranslations } from '@/i18n/client'
import { Field, inputClass } from '@/shared/components/form'
import type { ModalForm } from '@/shared/components/tok-scan-modal'

import type { BillingErrorCode } from '../../validation/errors'

/**
 * 🛡 The approver's PIN (guide p.17 "PIN re-entry"): 4 digits, hidden. Only on a staff device —
 * the owner signed in with their password approves by themselves.
 */
export function PinField<F extends string>({
     form,
}: {
     form: ModalForm<F | 'pin', BillingErrorCode>
}) {
     const copy = useTranslations('billing').m.desk
     return (
          <Field
               id={form.id('pin')}
               label={copy.pin}
               hint={copy.pinHint}
               error={form.error('pin')}
               required
          >
               <div className="relative">
                    <ShieldCheck
                         aria-hidden
                         className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-brand-700"
                    />
                    <input
                         {...form.fieldProps('pin')}
                         type="password"
                         inputMode="numeric"
                         autoComplete="off"
                         maxLength={4}
                         required
                         onChange={() => form.clearError('pin')}
                         className={`${inputClass} tabular pl-10 tracking-[0.5em]`}
                    />
               </div>
          </Field>
     )
}
