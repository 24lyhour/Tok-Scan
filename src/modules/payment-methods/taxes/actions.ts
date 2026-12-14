'use server'

import { revalidatePath } from 'next/cache'

import { getWritableOrgContext } from '@/modules/tenancy'
import { formValues } from '@/shared/lib/validation'

import {
     type PaymentMethodsErrorCode,
     type PaymentMethodsFormState,
     validate,
} from '../validation/errors'
import {
     TAX_FIELDS,
     type TaxKind,
     type TaxPercentField,
     taxPercentSchema,
     taxSwitchSchema,
} from '../validation/taxes.schema'

/** Owner / admin of this branch, in their own browser (not a staff device) */
async function context() {
     const ctx = await getWritableOrgContext()
     return ctx.staffMode || !ctx.canSetUp ? null : ctx
}

/**
 * Write one tax of this branch (only the `taxes` group). New orders and bills use it from now on;
 * orders already placed keep the amounts they were priced with.
 */
async function saveTax(kind: TaxKind, patch: { enabled?: boolean; percent?: number }) {
     const ctx = await context()
     if (!ctx) return false
     const { payload, user, outlet } = ctx
     const fields = TAX_FIELDS[kind]
     try {
          await payload.update({
               collection: 'outlets',
               id: outlet.id,
               data: {
                    taxes: {
                         ...outlet.taxes,
                         ...(patch.enabled !== undefined
                              ? { [fields.enabled]: patch.enabled }
                              : {}),
                         ...(patch.percent !== undefined
                              ? { [fields.percent]: patch.percent }
                              : {}),
                    },
               },
               user,
               overrideAccess: false,
          })
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Taxes: saving failed', kind })
          return false
     }
     // The POS, the guest menu's cart and every new bill follow it
     revalidatePath('/', 'layout')
     return true
}

export type TaxSwitchResult = { ok: true } | { ok: false; error: PaymentMethodsErrorCode }

/** VAT or the service charge on / off — the moment the switch is flipped */
export async function setTaxEnabled(input: unknown): Promise<TaxSwitchResult> {
     const parsed = taxSwitchSchema.safeParse(input)
     if (!parsed.success) return { ok: false, error: 'generic' }
     const saved = await saveTax(parsed.data.kind, { enabled: parsed.data.enabled })
     return saved ? { ok: true } : { ok: false, error: 'generic' }
}

/** Change a tax's % (the Edit window) */
export async function saveTaxPercent(
     _prev: PaymentMethodsFormState<TaxPercentField>,
     formData: FormData,
): Promise<PaymentMethodsFormState<TaxPercentField>> {
     const result = validate(taxPercentSchema, formValues(formData))
     if (!result.ok) return { status: 'error', fieldErrors: result.fieldErrors }
     const saved = await saveTax(result.data.kind, { percent: result.data.percent })
     return saved ? { status: 'idle' } : { status: 'error', formError: 'generic' }
}
