'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { getTranslations } from '@/i18n/server'
import { getWritableOrgContext } from '@/modules/tenancy'
import { drawerCurrenciesOf } from '@/modules/tenancy/rules'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formValues } from '@/shared/lib/validation'

import {
     addMovement,
     closeDrawer,
     continueDrawer,
     openDrawer,
     openFromLastShift,
} from '../server/drawer'
import {
     type CloseDrawerField,
     closeDrawerSchema,
     type ContinueDrawerField,
     continueDrawerSchema,
     type MovementField,
     movementSchema,
     openDrawerSchema,
     type OpenFromField,
     openFromSchema,
     requiredAmounts,
     validateDrawer,
} from '../validation/drawer.schema'
import { type BillingFormState, validate } from '../validation/errors'

/** The owner, or staff who may take payments (guide p.17: Manager, Cashier) */
async function cashierContext() {
     const ctx = await getWritableOrgContext()
     return ctx.can.processPayments ? ctx : null
}

const drawerIdSchema = z.coerce.number().int().positive()

/** The drawer amounts this branch requires (its drawer currencies): empty → amountRequired */
const required = (
     ctx: NonNullable<Awaited<ReturnType<typeof cashierContext>>>,
     form: Parameters<typeof requiredAmounts>[0],
) => requiredAmounts(form, drawerCurrenciesOf(ctx.outlet))

function refresh() {
     revalidatePath(APP_ROUTES.cashDrawer)
     revalidatePath(APP_ROUTES.billing)
     revalidatePath(APP_ROUTES.pos)
}

/**
 * "Open drawer" with the float, dollars and Riel (Module 3 spec §4) — or, with `fromDrawerId`,
 * from the cash the last shift left (decided 2026-12-15): the float is its count, plus cash added
 */
export async function openCashDrawer(
     _prev: BillingFormState<OpenFromField>,
     formData: FormData,
): Promise<BillingFormState<OpenFromField>> {
     const ctx = await cashierContext()
     if (!ctx) return { status: 'error', formError: 'generic' }
     const fromId = formData.get('fromDrawerId')
     if (fromId) {
          const from = drawerIdSchema.safeParse(fromId)
          const result = validateDrawer(openFromSchema, formValues(formData), required(ctx, 'open'))
          if (!from.success) return { status: 'error', formError: 'generic' }
          if (!result.ok) return { status: 'error', fieldErrors: result.fieldErrors }
          const { m } = await getTranslations('billing')
          const { float, floatKhr, addUsd, addKhr } = result.data
          const opened = await openFromLastShift(
               ctx,
               from.data,
               { usd: float, khr: floatKhr },
               { usd: addUsd, khr: addKhr, reason: m.drawer.addedReason },
          )
          if (!opened.ok) return { status: 'error', formError: opened.error }
          refresh()
          return { status: 'idle' }
     }
     const result = validateDrawer(openDrawerSchema, formValues(formData), required(ctx, 'open'))
     if (!result.ok) return { status: 'error', fieldErrors: result.fieldErrors }

     const opened = await openDrawer(ctx, result.data)
     if (!opened.ok) return { status: 'error', formError: opened.error }
     refresh()
     return { status: 'idle' }
}

/** Pay in / pay out on the open drawer */
export async function addCashMovement(
     _prev: BillingFormState<MovementField>,
     formData: FormData,
): Promise<BillingFormState<MovementField>> {
     const ctx = await cashierContext()
     if (!ctx) return { status: 'error', formError: 'generic' }
     const result = validate(movementSchema, formValues(formData))
     if (!result.ok) return { status: 'error', fieldErrors: result.fieldErrors }

     const saved = await addMovement(ctx, result.data)
     if (!saved.ok) {
          return saved.error === 'notEnoughCash'
               ? { status: 'error', fieldErrors: { amount: 'notEnoughCash' } }
               : { status: 'error', formError: saved.error }
     }
     refresh()
     return { status: 'idle' }
}

/** "Close drawer" with the cash counted */
export async function closeCashDrawer(
     _prev: BillingFormState<CloseDrawerField>,
     formData: FormData,
): Promise<BillingFormState<CloseDrawerField>> {
     const ctx = await cashierContext()
     const drawerId = drawerIdSchema.safeParse(formData.get('drawerId'))
     if (!ctx || !drawerId.success) return { status: 'error', formError: 'generic' }
     const result = validateDrawer(closeDrawerSchema, formValues(formData), required(ctx, 'close'))
     if (!result.ok) return { status: 'error', fieldErrors: result.fieldErrors }

     // The owner and managers may close anyone's open drawer (a cashier who left without closing)
     const { leftUsd, leftKhr, ...count } = result.data
     const closed = await closeDrawer(
          ctx,
          drawerId.data,
          { ...count, left: { usd: leftUsd, khr: leftKhr } },
          {
               anyDrawer: ctx.can.viewReports,
          },
     )
     if (!closed.ok) {
          return closed.field
               ? { status: 'error', fieldErrors: { [closed.field]: closed.error } }
               : { status: 'error', formError: closed.error }
     }
     refresh()
     return { status: 'idle' }
}

/**
 * "Continue {name}'s drawer": count the cash in another person's open drawer — it closes with that
 * count and the signed-in person's opens with it (a handover)
 */
export async function continueCashDrawer(
     _prev: BillingFormState<ContinueDrawerField>,
     formData: FormData,
): Promise<BillingFormState<ContinueDrawerField>> {
     const ctx = await cashierContext()
     const drawerId = drawerIdSchema.safeParse(formData.get('drawerId'))
     if (!ctx || !drawerId.success) return { status: 'error', formError: 'generic' }
     const result = validateDrawer(
          continueDrawerSchema,
          formValues(formData),
          required(ctx, 'continue'),
     )
     if (!result.ok) return { status: 'error', fieldErrors: result.fieldErrors }

     const { addUsd, addKhr, ...count } = result.data
     const { m } = await getTranslations('billing')
     const taken = await continueDrawer(ctx, drawerId.data, count, {
          usd: addUsd,
          khr: addKhr,
          reason: m.drawer.addedReason,
     })
     if (!taken.ok) {
          return taken.field
               ? { status: 'error', fieldErrors: { [taken.field]: taken.error } }
               : { status: 'error', formError: taken.error }
     }
     refresh()
     return { status: 'idle' }
}
